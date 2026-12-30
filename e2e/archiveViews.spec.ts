import type { Page } from "@playwright/test";
import { createNotificationSettings } from "../src/lib/types/domain";
import { E2E_STEP_TIMEOUT_MS } from "./constants";
import { expect, sendRuntimeMessage, test } from "./fixtures";
import { openOptionsPage } from "./pages/options";
import { openPopup } from "./pages/popup";

async function selectService(page: Page, name: string) {
  await page.locator("#kansu-service-select").click();
  await page.getByRole("option", { name, exact: true }).click();
  await expect(page.locator("#kansu-service-select")).toHaveText(name);
}

test("保存データをポップアップ・独立したウィンドウ・設定で検索でき、監視停止中にも切り替えられる", async ({
  context,
  page,
  extensionId,
}) => {
  const now = new Date().toISOString();
  for (const [id, name, enabled, titles] of [
    ["a", "書店", true, ["小説"]],
    ["b", "図書館", false, ["絵本", "図鑑"]],
  ] as const) {
    const saved = await sendRuntimeMessage<{ ok: boolean }>(context, extensionId, {
      type: "configs/save",
      payload: {
        id,
        name,
        enabled,
        notificationSettings: createNotificationSettings(),
        updatedAt: now,
        urlPatterns: [`https://example.org/${id}/*`],
        observeRootSelector: "body",
        itemSelector: "article",
        uniqueKeyField: "title",
        fieldRules: [{ name: "title", selector: "h2", type: "text" }],
      },
    });
    expect(saved.ok).toBe(true);
    const inserted = await sendRuntimeMessage<{ ok: boolean }>(context, extensionId, {
      type: "records/bulkUpsert",
      payload: {
        records: titles.map((raw) => ({
          serviceId: id,
          uniqueKey: raw,
          extractedAt: now,
          fieldValues: { title: { raw, normalized: raw } },
        })),
      },
    });
    expect(inserted.ok).toBe(true);
  }

  const popup = await context.newPage();
  await openPopup(popup, extensionId);
  await popup.getByRole("button", { name: "ここで検索" }).click();
  await selectService(popup, "書店");
  await expect(popup.getByRole("cell", { name: "小説" })).toBeVisible();
  await popup.getByRole("button", { name: "メニューに戻る" }).click();
  const opened = context.waitForEvent("page", { timeout: E2E_STEP_TIMEOUT_MS });
  await popup.getByRole("button", { name: "別ウィンドウで検索" }).click();
  const archive = await opened;
  await expect(archive).toHaveURL(`chrome-extension://${extensionId}/archive.html`);
  await popup.close();
  await selectService(archive, "図書館");
  await expect(archive.getByRole("cell", { name: "絵本" })).toBeVisible();
  await archive.getByPlaceholder("キーワードを入力").fill("図");
  await expect(archive.getByRole("cell", { name: "絵本" })).toHaveCount(0);
  await expect(archive.getByRole("cell", { name: "図鑑" })).toBeVisible();

  await openOptionsPage(page, extensionId);
  await page.getByRole("tab", { name: "保存データ" }).click();
  await selectService(page, "書店");
  await expect(page.getByRole("cell", { name: "小説" })).toBeVisible();
  await selectService(page, "図書館");
  await expect(page.getByRole("cell", { name: "絵本" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "小説" })).toHaveCount(0);
  const added = await sendRuntimeMessage<{ ok: boolean }>(context, extensionId, {
    type: "records/bulkUpsert",
    payload: {
      records: [
        {
          serviceId: "b",
          uniqueKey: "地図",
          extractedAt: now,
          fieldValues: { title: { raw: "地図", normalized: "地図" } },
        },
      ],
    },
  });
  expect(added.ok).toBe(true);
  await archive.getByRole("button", { name: "再読み込み" }).click();
  await expect(archive.getByRole("cell", { name: "地図" })).toBeVisible();
  await expect(archive.getByPlaceholder("キーワードを入力")).toHaveValue("図");
  await expect(archive.getByRole("cell", { name: "絵本" })).toHaveCount(0);
  // 開いている間に選択中の検索・ソート項目が別の名前に変わった場合も再検索する。
  const changed = await sendRuntimeMessage<{ ok: boolean }>(context, extensionId, {
    type: "configs/save",
    payload: {
      id: "b",
      name: "図書館",
      enabled: false,
      notificationSettings: createNotificationSettings(),
      updatedAt: now,
      urlPatterns: ["https://example.org/b/*"],
      observeRootSelector: "body",
      itemSelector: "article",
      uniqueKeyField: "book",
      fieldRules: [{ name: "book", selector: "h2", type: "text" }],
    },
  });
  expect(changed.ok).toBe(true);
  const renamed = await sendRuntimeMessage<{ ok: boolean }>(context, extensionId, {
    type: "records/bulkUpsert",
    payload: {
      records: [
        {
          serviceId: "b",
          uniqueKey: "図録",
          extractedAt: now,
          fieldValues: { book: { raw: "図録", normalized: "図録" } },
        },
      ],
    },
  });
  expect(renamed.ok).toBe(true);
  await archive.getByRole("button", { name: "再読み込み" }).click();
  await expect(archive.getByRole("cell", { name: "図録" })).toBeVisible();
  await expect(archive.getByRole("cell", { name: "地図" })).toHaveCount(0);
  await expect(archive.getByPlaceholder("キーワードを入力")).toHaveValue("図");

  const deleted = await sendRuntimeMessage<{ ok: boolean }>(context, extensionId, {
    type: "configs/delete",
    payload: { id: "b", deleteRecords: true },
  });
  expect(deleted.ok).toBe(true);
  await archive.getByRole("button", { name: "再読み込み" }).click();
  await expect(archive.getByRole("cell", { name: "小説" })).toBeVisible();
  await expect(archive.getByRole("cell", { name: "地図" })).toHaveCount(0);
  await expect(archive.getByRole("cell", { name: "図録" })).toHaveCount(0);
  await archive.close();
});
