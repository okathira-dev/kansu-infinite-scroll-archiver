import { execFileSync } from "node:child_process";
import { E2E_BACKGROUND_SYNC_TIMEOUT_MS, E2E_STEP_TIMEOUT_MS } from "./constants";
import { expect, sendRuntimeMessage, test } from "./fixtures";
import { openPopup } from "./pages/popup";

const root = "https://okathira.github.io/kansu-infinite-scroll-archiver/";
const url = `${root}tutorial/`;

test("体験開始で本棚だけの設定を追加し、初回とスクロール後の書名を検索できる", async ({
  context,
  page,
  extensionId,
}) => {
  execFileSync(process.execPath, ["scripts/build-site.mjs"]);
  const files = new Map([
    [url, "tutorial/index.html"],
    [`${root}tutorial.js`, "tutorial.js"],
    [`${root}style.css`, "style.css"],
    [`${root}mark.svg`, "mark.svg"],
  ]);
  const unexpected: string[] = [];
  await context.route(/^https?:/, async (route) => {
    const request = route.request();
    const file = files.get(request.url());
    if (!file || request.method() !== "GET") {
      unexpected.push(request.url());
      await route.abort();
      return;
    }
    await route.fulfill({ path: `site-dist/${file}` });
  });
  await openPopup(page, extensionId);
  // 拡張 API による新規タブの初回遷移は Playwright のルートを通らないため、
  // 開こうとした URL を記録し、テスト用タブで同じ URL の生成物を読み込む。
  await page.evaluate(() => {
    const api = (globalThis as { chrome?: { tabs: { create: unknown } } }).chrome;
    if (!api) throw new Error("拡張 API が利用できません");
    api.tabs.create = async ({ url }: { url: string }) => {
      document.body.dataset.tutorialUrl = url;
    };
  });
  await page.getByRole("button", { name: "チュートリアルを試す" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-tutorial-url", url);
  const shelf = await context.newPage();
  await shelf.goto(url, { timeout: E2E_STEP_TIMEOUT_MS });
  await expect(shelf.locator(".volume")).toHaveCount(12);
  const search = async (keyword = "") => {
    const result = await sendRuntimeMessage<{
      ok: boolean;
      data: { total: number; records: { uniqueKey: string }[] };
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
  expect((await search("海")).records.map((record) => record.uniqueKey)).toEqual([
    "001",
    "002",
    "003",
    "013",
    "017",
    "023",
  ]);
  expect(unexpected).toEqual([]);
});
