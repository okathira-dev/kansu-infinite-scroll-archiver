import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import type { Page } from "@playwright/test";
import { E2E_BACKGROUND_SYNC_TIMEOUT_MS, E2E_STEP_TIMEOUT_MS } from "./constants";
import { createFeedConfig } from "./feedConfig";
import { expect, sendRuntimeMessage, test } from "./fixtures";
import { openPopup } from "./pages/popup";

// 体験例間でビルド出力を共有するため、このファイルは1ワーカーで検証する。
test.describe.configure({ mode: "default" });
test.beforeAll(() => {
  execFileSync(process.execPath, ["scripts/build-site.mjs"]);
});

const root = "https://okathira.github.io/kansu-infinite-scroll-archiver/";
const url = `${root}tutorial/`;

test("PR のプレビューをファイルから開き、3つの体験例を操作できる", async ({ page }) => {
  execFileSync(process.execPath, ["scripts/build-site.mjs", "--offline"]);
  await page.goto(pathToFileURL("site-preview/chat/index.html").href);
  const comments = page.getByRole("region", { name: "配信のコメント欄" });
  await expect(comments).toContainText("月明かり");
  await comments.getByRole("button", { name: "再生" }).click();
  await expect(comments).not.toContainText("月明かり", { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS });
  await expect(comments.getByRole("article")).toHaveCount(5);
  await page.getByRole("link", { name: "タイムライン" }).click();
  await page.locator("#next").scrollIntoViewIfNeeded();
  await expect(page.locator(".entry")).toHaveCount(16);
  await page.getByRole("link", { name: "本棚" }).click();
  await expect(page.locator(".volume")).toHaveCount(12);
  await page.getByRole("link", { name: "配信のコメント欄" }).click();
  await expect(comments).toContainText("月明かり");
});

async function recordTutorialUrl(page: Page) {
  // 拡張 API による新規タブの初回遷移は Playwright のルートを通らないため、
  // 開こうとした URL を記録し、テスト用タブで同じ URL の生成物を読み込む。
  await page.evaluate(() => {
    const api = (globalThis as { chrome?: { tabs: { create: unknown } } }).chrome;
    if (!api) throw new Error("拡張 API が利用できません");
    api.tabs.create = async ({ url }: { url: string }) => {
      document.body.dataset.tutorialUrl = url;
    };
  });
}

test("体験用の本棚で初回と追加分の書名と表紙 URL を取り込める", async ({
  context,
  page,
  extensionId,
}) => {
  const files = new Map([
    [url, "tutorial/index.html"],
    [`${root}tutorial.js`, "tutorial.js"],
    [`${root}style.css`, "style.css"],
    [`${root}mark.svg`, "mark.svg"],
  ]);
  for (let i = 1; i <= 24; i++) {
    const path = `covers/${String(i).padStart(2, "0")}.webp`;
    files.set(root + path, path);
  }
  const unexpected: string[] = [];
  let coverRequests = 0;
  await context.route(/^https?:/, async (route) => {
    const request = route.request();
    const file = files.get(request.url());
    if (!file || request.method() !== "GET") {
      unexpected.push(request.url());
      await route.abort();
      return;
    }
    if (file.startsWith("covers/")) coverRequests++;
    await route.fulfill({ path: `site-dist/${file}` });
  });
  await openPopup(page, extensionId);
  await recordTutorialUrl(page);
  await page.getByRole("button", { name: "チュートリアルを試す" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-tutorial-url", url);
  const shelf = await context.newPage();
  await shelf.goto(url, { timeout: E2E_STEP_TIMEOUT_MS });
  await expect(shelf.locator(".volume")).toHaveCount(12);
  const search = async (keyword = "") => {
    const result = await sendRuntimeMessage<{
      ok: boolean;
      data: {
        total: number;
        records: { uniqueKey: string; fieldValues: { 表紙: { raw: string } } }[];
      };
    }>(context, extensionId, {
      type: "records/search",
      payload: {
        serviceId: "kansu-tutorial-books",
        keyword,
        targetFieldNames: ["書名"],
        sortBy: "番号",
        sortOrder: "asc",
        page: 1,
        pageSize: 30,
      },
    });
    expect(result.ok).toBe(true);
    return result.data;
  };
  const sync = { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS };
  await expect.poll(async () => (await search()).total, sync).toBe(12);
  await shelf.locator("#more").scrollIntoViewIfNeeded();
  await expect(shelf.locator(".volume")).toHaveCount(24);
  await expect.poll(async () => (await search()).total, sync).toBe(24);
  const covers = shelf.locator("img.cover");
  await expect(covers).toHaveCount(24);
  await covers.evaluateAll((images) =>
    Promise.all(images.map((img) => (img as HTMLImageElement).decode())),
  );
  const urls = await covers.evaluateAll((images) =>
    images.map((img) => (img as HTMLImageElement).src),
  );
  expect(new Set(urls).size).toBe(24);
  expect((await search()).records.map((record) => record.fieldValues.表紙.raw)).toEqual(urls);
  expect((await search("海")).records.map((record) => record.uniqueKey)).toEqual([
    "001",
    "002",
    "003",
    "013",
    "017",
    "023",
  ]);
  await page.locator("#toggle-main-ui").click();
  const panel = shelf.locator("#kansu-main-panel");
  await panel.getByPlaceholder("キーワードを入力").fill("海");
  await expect(panel.locator("canvas")).toHaveCount(6);
  await expect(panel.getByRole("img", { name: "『海と雲のあいだ』の表紙" })).toBeVisible();
  // 検索パネルは本棚の読み込み済み画像を使い、再取得しない。
  expect(coverRequests).toBe(24);
  expect(unexpected).toEqual([]);
});

for (const kind of ["chat", "timeline"] as const) {
  const chat = kind === "chat";
  test(
    chat
      ? "配信のコメント欄から流れて消えたコメントを検索できる"
      : "スクロールで追加した投稿を検索できる",
    async ({ context, page, extensionId }) => {
      const target = `${root + kind}/`;
      await context.route(/^https?:/, async (route) => {
        const url = route.request().url();
        const file =
          url === target
            ? `${kind}/index.html`
            : ["style.css", "mark.svg", "stream.js"].find((name) => root + name === url);
        if (!file) return route.abort();
        return route.fulfill({ path: `site-dist/${file}` });
      });
      await openPopup(page, extensionId);
      const saved = await sendRuntimeMessage<{ ok: boolean }>(context, extensionId, {
        type: "configs/save",
        payload: { ...createFeedConfig("a", "広域の設定"), urlPatterns: ["<all_urls>"] },
      });
      expect(saved.ok).toBe(true);
      await recordTutorialUrl(page);
      await page
        .getByLabel("体験するページ")
        .selectOption({ label: chat ? "配信のコメント欄" : "タイムライン" });
      await page.getByRole("button", { name: "チュートリアルを試す" }).click();
      await expect(page.locator("body")).toHaveAttribute("data-tutorial-url", target);
      const demo = await context.newPage();
      await demo.goto(target, { timeout: E2E_STEP_TIMEOUT_MS });
      const total = async (keyword = "") => {
        const result = await sendRuntimeMessage<{ ok: boolean; data: { total: number } }>(
          context,
          extensionId,
          {
            type: "records/search",
            payload: {
              serviceId: `kansu-tutorial-${kind}`,
              keyword,
              targetFieldNames: ["本文"],
              sortBy: "番号",
              sortOrder: "asc",
              page: 1,
              pageSize: 30,
            },
          },
        );
        expect(result.ok).toBe(true);
        return result.data.total;
      };
      const sync = { timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS };
      await expect.poll(() => total(), sync).toBe(chat ? 5 : 8);
      if (chat) {
        await demo.getByRole("button", { name: "再生" }).click();
        await expect(demo.locator(".message").filter({ hasText: "月明かり" })).toHaveCount(0, sync);
        await demo.getByRole("button", { name: "一時停止" }).click();
        await expect.poll(() => total(), sync).toBeGreaterThan(5);
        expect(await total("月明かり")).toBe(1);
      } else {
        await demo.locator("#next").scrollIntoViewIfNeeded();
        await expect.poll(() => total(), sync).toBe(16);
        expect(await total("灯台")).toBe(2);
      }
    },
  );
}
