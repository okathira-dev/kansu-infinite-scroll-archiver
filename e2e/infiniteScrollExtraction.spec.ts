import { readFile } from "node:fs/promises";
import path from "node:path";
import type { BrowserContext } from "@playwright/test";
import { E2E_BACKGROUND_SYNC_TIMEOUT_MS, E2E_STEP_TIMEOUT_MS } from "./constants";
import { createFeedConfig } from "./feedConfig";
import { expect, sendRuntimeMessage, test } from "./fixtures";

const FIXTURE_URL = "https://example.com/kansu-e2e/infinite-scroll";
const FIXTURE_FILE = path.resolve("./debug-fixtures/infinite-scroll.html");
const buildThumbUrl = (n: number) => `https://picsum.photos/seed/post-${n}/160/90`;

interface ResponseError {
  code: string;
  message: string;
  details?: unknown;
}

type RuntimeResponse<TData> = { ok: true; data: TData } | { ok: false; error: ResponseError };

interface SearchRecord {
  serviceId: string;
  uniqueKey: string;
  fieldValues: Record<string, { raw: string; normalized: string }>;
}

interface SearchResponseData {
  records: SearchRecord[];
  total: number;
}

function assertSuccess<TData>(
  response: RuntimeResponse<TData>,
  failureContext: string,
): asserts response is { ok: true; data: TData } {
  if (response.ok) {
    return;
  }

  throw new Error(
    `${failureContext}: ${response.error.code} ${response.error.message} ${JSON.stringify(response.error.details ?? {})}`,
  );
}

const buildSearchRequest = (serviceId: string) => ({
  type: "records/search" as const,
  payload: {
    serviceId,
    keyword: "",
    targetFieldNames: ["title", "link", "thumbnail", "digits"],
    sortBy: "title",
    sortOrder: "asc" as const,
    page: 1,
    pageSize: 20,
  },
});

test("無限スクロール抽出: 初回抽出とDOM追加後の再抽出", async ({ context, page, extensionId }) => {
  const serviceId = `service-e2e-infinite-${Date.now()}`;
  const fixtureHtml = await readFile(FIXTURE_FILE, "utf8");

  await page.route(FIXTURE_URL, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: fixtureHtml,
    });
  });

  const saveResponse = await sendRuntimeMessage<
    RuntimeResponse<{
      configId: string;
    }>
  >(context, extensionId, {
    type: "configs/save",
    payload: createFeedConfig(serviceId, "E2E Infinite Scroll Fixture"),
  });
  assertSuccess(saveResponse, "設定投入失敗");

  await page.goto(FIXTURE_URL);
  await page.waitForSelector("#feed .item", { timeout: E2E_STEP_TIMEOUT_MS });

  await expect
    .poll(
      async () => {
        const response = await sendRuntimeMessage<RuntimeResponse<SearchResponseData>>(
          context,
          extensionId,
          buildSearchRequest(serviceId),
        );
        assertSuccess(response, "初回抽出待機中の検索失敗");
        return response.data.total;
      },
      {
        timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS,
        message: "初回抽出未達: records/search の total が 2 にならない",
      },
    )
    .toBe(2);

  await page.click("#add-item");

  await expect
    .poll(
      async () => {
        const response = await sendRuntimeMessage<RuntimeResponse<SearchResponseData>>(
          context,
          extensionId,
          buildSearchRequest(serviceId),
        );
        assertSuccess(response, "再抽出待機中の検索失敗");
        return response.data.total;
      },
      {
        timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS,
        message: "再抽出未達: DOM 追加後に total が 3 にならない",
      },
    )
    .toBe(3);

  await page.click("#add-items-10");

  await expect
    .poll(
      async () => {
        const response = await sendRuntimeMessage<RuntimeResponse<SearchResponseData>>(
          context,
          extensionId,
          buildSearchRequest(serviceId),
        );
        assertSuccess(response, "一括追加後の再抽出待機中の検索失敗");
        return response.data.total;
      },
      {
        timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS,
        message: "一括追加後の再抽出未達: DOM 一括追加後に total が 13 にならない",
      },
    )
    .toBe(13);

  const finalResponse = await sendRuntimeMessage<RuntimeResponse<SearchResponseData>>(
    context,
    extensionId,
    buildSearchRequest(serviceId),
  );
  assertSuccess(finalResponse, "最終確認の検索失敗");
  const post3 = finalResponse.data.records.find(
    (record) => record.uniqueKey === "https://example.com/post-3",
  );
  const post13 = finalResponse.data.records.find(
    (record) => record.uniqueKey === "https://example.com/post-13",
  );
  expect(post3?.fieldValues.link?.raw).toBe("https://example.com/post-3");
  expect(post3?.fieldValues.thumbnail?.raw).toBe(buildThumbUrl(3));
  expect(post3?.fieldValues.digits?.raw).toBe("3");
  expect(post13?.fieldValues.link?.raw).toBe("https://example.com/post-13");
  expect(post13?.fieldValues.thumbnail?.raw).toBe(buildThumbUrl(13));
  expect(post13?.fieldValues.digits?.raw).toBe("13");
});

const readBadges = async (context: BrowserContext, extensionId: string) => {
  const worker = context
    .serviceWorkers()
    .find((entry) => entry.url().startsWith(`chrome-extension://${extensionId}/`));
  if (!worker) throw new Error("拡張のワーカーが見つかりません");
  return worker.evaluate(async () => {
    const api = (
      globalThis as {
        chrome?: {
          tabs: { query: (filter: object) => Promise<{ id: number }[]> };
          action: { getBadgeText: (options: { tabId: number }) => Promise<string> };
        };
      }
    ).chrome;
    if (!api) throw new Error("バッジを取得できません");
    const tabs = await api.tabs.query({});
    return Promise.all(tabs.map(({ id }) => api.action.getBadgeText({ tabId: id })));
  });
};

test("サービス別の監視バッジと保存通知が対象タブだけに反映される", async ({
  context,
  page,
  extensionId,
}) => {
  const badge = () => readBadges(context, extensionId);
  await page.route(FIXTURE_URL, (route) =>
    route.fulfill({ contentType: "text/html", body: '<main id="feed"></main>' }),
  );
  const config = {
    id: "notification-test",
    name: "通知確認",
    enabled: true,
    urlPatterns: [FIXTURE_URL],
    observeRootSelector: "#feed",
    itemSelector: ".item",
    uniqueKeyField: "title",
    fieldRules: [{ name: "title", selector: ".title", type: "text" }],
    updatedAt: new Date().toISOString(),
  };
  const save = async (enabled: boolean) => {
    assertSuccess(
      await sendRuntimeMessage<RuntimeResponse<unknown>>(context, extensionId, {
        type: "configs/save",
        payload: {
          ...config,
          notificationSettings: {
            badge: { showMonitoringIndicator: true, showTotalSavedCount: enabled },
            toast: { enabled, showIncrementCount: true },
          },
        },
      }),
      "通知設定の保存に失敗",
    );
  };
  const addRecord = (title: string) =>
    page.locator("#feed").evaluate((el, text) => {
      el.innerHTML = '<article class="item"><span class="title"></span></article>';
      el.querySelector(".title")?.append(text);
    }, title);
  await save(true);
  await page.goto(FIXTURE_URL);
  await expect.poll(badge, { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS }).toContain("ON");
  await addRecord("1件目");
  const notice = page.getByText("「通知確認」のアーカイブを保存しました");
  await expect(notice).toBeVisible({ timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS });
  await expect(page.getByText(/新規 1 件・更新 0 件/)).toBeVisible();
  await expect.poll(badge, { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS }).toContain("1");
  await save(false);
  await page.reload();
  await expect.poll(badge, { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS }).toContain("ON");
  await addRecord("2件目");
  await expect
    .poll(
      async () => {
        const response = await sendRuntimeMessage<RuntimeResponse<SearchResponseData>>(
          context,
          extensionId,
          buildSearchRequest(config.id),
        );
        assertSuccess(response, "件数の確認に失敗");
        return response.data.total;
      },
      { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS },
    )
    .toBe(2);
  await expect.poll(badge, { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS }).toContain("ON");
  await expect(notice).toHaveCount(0);
  await page.goto("about:blank");
  await expect.poll(badge, { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS }).not.toContain("ON");
});

for (const action of ["無効化", "削除"] as const) {
  test(`開いたままのタブで設定を${action}すると監視と保存が停止する`, async ({
    context,
    page,
    extensionId,
  }) => {
    const config = createFeedConfig("stop", "監視停止");
    const send = (type: string, payload: unknown) =>
      sendRuntimeMessage<{ ok: boolean; data?: { count: number }; error?: { code: string } }>(
        context,
        extensionId,
        { type, payload },
      );
    await page.route(FIXTURE_URL, (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<main id="feed"><div class="item"><a class="link" href="/a">A</a></div></main>',
      }),
    );
    expect((await send("configs/save", config)).ok).toBe(true);
    await page.goto(FIXTURE_URL);
    const badges = () => readBadges(context, extensionId);
    const sync = { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS };
    await expect.poll(badges, sync).toContain("1");
    const result =
      action === "削除"
        ? await send("configs/delete", { id: config.id, deleteRecords: true })
        : await send("configs/save", { ...config, enabled: false });
    expect(result.ok).toBe(true);
    await expect.poll(async () => (await badges()).every((text) => text === ""), sync).toBe(true);
    await page
      .locator("#feed")
      .evaluate((feed) =>
        feed.insertAdjacentHTML(
          "beforeend",
          '<div class="item"><a class="link" href="/b">B</a></div>',
        ),
      );
    const late = await send("records/bulkUpsert", {
      records: [
        {
          serviceId: config.id,
          uniqueKey: "b",
          extractedAt: new Date().toISOString(),
          fieldValues: { link: { raw: "b", normalized: "b" } },
        },
      ],
    });
    expect(late.error?.code).toBe("MONITORING_STOPPED");
    const count = await send("records/countByServiceId", { serviceId: config.id });
    expect(count.data?.count).toBe(action === "削除" ? 0 : 1);
  });
}
