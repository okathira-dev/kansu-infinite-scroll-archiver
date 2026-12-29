import type { Page } from "@playwright/test";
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
  await archive.close();
});
