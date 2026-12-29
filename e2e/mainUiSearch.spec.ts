import { readFile } from "node:fs/promises";
import path from "node:path";
import { E2E_BACKGROUND_SYNC_TIMEOUT_MS, E2E_STEP_TIMEOUT_MS } from "./constants";
import { expect, sendRuntimeMessage, test } from "./fixtures";
import { waitForMainPanel } from "./pages/mainPanel";
import { openPopup } from "./pages/popup";

const FIXTURE_URL = "https://example.com/kansu-e2e/infinite-scroll";
const FIXTURE_FILE = path.resolve("./debug-fixtures/infinite-scroll.html");

interface ResponseError {
  code: string;
  message: string;
  details?: unknown;
}

type RuntimeResponse<TData> = { ok: true; data: TData } | { ok: false; error: ResponseError };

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

test("メインUI: 前面で位置と寸法を変更し、検索・ソート・ページ移動を実行できる", async ({
  context,
  page,
  extensionId,
}) => {
  const serviceId = `service-e2e-main-ui-${Date.now()}`;
  let requests = 0;
  await page.route("https://picsum.photos/**", (route) => {
    requests++;
    return route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="teal"/></svg>',
    });
  });
  const fixtureHtml = await readFile(FIXTURE_FILE, "utf8");

  await page.route(FIXTURE_URL, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: fixtureHtml,
    });
  });

  const saveResponse = await sendRuntimeMessage<RuntimeResponse<{ configId: string }>>(
    context,
    extensionId,
    {
      type: "configs/save",
      payload: {
        id: serviceId,
        name: "E2E Main UI Fixture",
        urlPatterns: ["https://example.com/kansu-e2e/*"],
        observeRootSelector: "#feed",
        itemSelector: ".item",
        uniqueKeyField: "link",
        fieldRules: [
          { name: "link", selector: ".link", type: "linkUrl" },
          { name: "title", selector: ".title", type: "text" },
          { name: "thumbnail", selector: ".thumb", type: "imageUrl" },
          { name: "digits", selector: ".title", type: "regex", regex: "(\\d+)" },
        ],
        enabled: true,
        updatedAt: new Date().toISOString(),
      },
    },
  );
  assertSuccess(saveResponse, "設定投入失敗");

  await page.goto(FIXTURE_URL);
  await page.waitForSelector("#feed .item", { timeout: E2E_STEP_TIMEOUT_MS });
  await page.click("#add-items-10");

  await page.evaluate(() => {
    const overlay = document.createElement("button");
    overlay.id = "host-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;width:100%;height:100%";
    overlay.onclick = () => {
      overlay.textContent = "操作済み";
    };
    document.body.append(overlay);
  });
  const popupPage = await context.newPage();
  const popup = await openPopup(popupPage, extensionId);
  await popup.clickToggleMainUi();
  await expect
    .poll(async () => await popup.getStatusText(), { timeout: E2E_STEP_TIMEOUT_MS })
    .toBe("メインUIの表示切替を送信しました");
  await popupPage.close();

  const mainPanel = await waitForMainPanel(page);
  await expect(mainPanel.getPanel()).toBeVisible();

  const panel = mainPanel.getPanel();
  const bounds = () =>
    panel.evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return { left, top, width, height };
    });
  const drag = async (handle: string, dx: number, dy: number) => {
    const target = panel.locator(`[data-handle="${handle}"]`);
    const box = await target.boundingBox();
    if (!box) throw new Error("操作位置を特定できません");
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 4 });
    await page.mouse.up();
  };
  const initial = await bounds();
  await drag("left", 60, 0);
  await expect.poll(bounds).toMatchObject({ width: initial.width - 60 });
  await drag("bottom", 0, -60);
  await expect.poll(bounds).toMatchObject({ height: initial.height - 60 });
  await drag("move", -100, 30);
  await expect.poll(bounds).toMatchObject({ left: initial.left - 40, top: initial.top + 30 });
  await panel.getByRole("button", { name: "右辺でサイズ変更" }).press("Shift+ArrowLeft");
  await expect.poll(bounds).toMatchObject({ width: initial.width - 61 });
  await page.locator("#host-overlay").click({ position: { x: 20, y: 20 } });
  await expect(page.locator("#host-overlay")).toHaveText("操作済み");
  await page.click("#kansu-service-select");
  await expect(page.locator("[data-slot='select-content']:visible")).toHaveCount(1);
  await page.locator("[data-slot='select-content']:visible [role='option']").first().click();
  await expect(page.locator("[data-slot='select-content']:visible")).toHaveCount(0);
  await page.click("#kansu-service-select");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.getByRole("listbox").press("Escape");
  await expect(page.locator("[data-slot='select-content']:visible")).toHaveCount(0);

  const configUpdateResponse = await sendRuntimeMessage<RuntimeResponse<{ configId: string }>>(
    context,
    extensionId,
    {
      type: "configs/save",
      payload: {
        id: serviceId,
        name: "E2E Main UI Fixture Updated",
        urlPatterns: ["https://example.com/kansu-e2e/*"],
        observeRootSelector: "#feed",
        itemSelector: ".item",
        uniqueKeyField: "link",
        fieldRules: [
          { name: "link", selector: ".link", type: "linkUrl" },
          { name: "title", selector: ".title", type: "text" },
          { name: "thumbnail", selector: ".thumb", type: "imageUrl" },
          { name: "digits", selector: ".title", type: "regex", regex: "(\\d+)" },
        ],
        enabled: true,
        updatedAt: new Date().toISOString(),
      },
    },
  );
  assertSuccess(configUpdateResponse, "設定更新失敗");
  await expect
    .poll(async () => await mainPanel.getPanel().locator("#kansu-service-select").textContent(), {
      timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS,
    })
    .toContain("E2E Main UI Fixture Updated");

  await mainPanel.fillKeyword("English headline #2");
  await expect(panel.getByText("合計 1 件", { exact: false })).toBeVisible();
  await expect(mainPanel.getPanel().getByText("English headline #2")).toBeVisible();

  await mainPanel.fillKeyword("");
  await expect
    .poll(async () => await mainPanel.getPanel().textContent(), {
      timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS,
    })
    .toContain("合計 12 件");
  // ページ番号は検索結果より先に変わる。次の操作は行の更新まで待つ。
  const rows = mainPanel.getPanel().locator("tbody tr");
  await expect(rows).toHaveCount(10);
  await expect(
    panel.getByRole("link", { name: "https://example.com/post-1", exact: true }),
  ).toHaveAttribute("target", "_blank");
  await expect(panel.getByRole("img", { name: "thumb-1", exact: true })).toBeVisible();
  const field = panel
    .getByRole("group", { name: "検索対象フィールド" })
    .getByRole("button", { name: "digits", exact: true, pressed: true });
  await field.click();
  await expect(
    panel
      .getByRole("group", { name: "検索対象フィールド" })
      .getByRole("button", { name: "digits", exact: true, pressed: false }),
  ).toBeVisible();
  await panel.getByText(/^検索条件/).click();
  await expect(panel.locator("#kansu-page-size")).toBeHidden();
  await panel
    .getByRole("navigation", { name: "表の上のページ移動" })
    .getByRole("button", { name: "次へ" })
    .click();
  await expect(mainPanel.getPanel().getByText("2 / 2 ページ")).toBeVisible();
  await expect(rows).toHaveCount(2);
  await mainPanel.goToPrevPage();
  await expect(mainPanel.getPanel().getByText("1 / 2 ページ")).toBeVisible();
  await expect(rows).toHaveCount(10);
  await page.keyboard.press("Alt+ArrowRight");
  await expect(mainPanel.getPanel().getByText("2 / 2 ページ")).toBeVisible();
  await expect(rows).toHaveCount(2);
  await page.keyboard.press("Alt+ArrowLeft");
  await expect(mainPanel.getPanel().getByText("1 / 2 ページ")).toBeVisible();
  await expect(rows).toHaveCount(10);

  await mainPanel.clickSortBy("digits");
  const digits = panel.getByRole("columnheader", { name: "digits" });
  await expect(digits).toHaveAttribute("aria-sort", "ascending");
  await expect(rows.first().getByRole("cell").last()).toHaveText("1");
  await mainPanel.clickSortBy("digits");
  await expect(digits).toHaveAttribute("aria-sort", "descending");
  await expect(rows.first().getByRole("cell").last()).toHaveText("12");
  expect(requests).toBe(12);
  await page.setViewportSize({ width: 310, height: 290 });
  await expect.poll(bounds).toEqual({ left: 0, top: 0, width: 310, height: 290 });
  await page.locator("#kansu-close-panel").click();
  await expect(panel).toHaveCount(0);
});
