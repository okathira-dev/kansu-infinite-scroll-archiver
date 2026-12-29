import { readFile } from "node:fs/promises";
import { E2E_BACKGROUND_SYNC_TIMEOUT_MS, E2E_STEP_TIMEOUT_MS } from "./constants";
import { expect, test } from "./fixtures";
import { openOptionsPage } from "./pages/options";

test("Options: サービス設定を追加して削除できる", async ({ page, extensionId }) => {
  const options = await openOptionsPage(page, extensionId);
  const serviceId = `service-e2e-options-${Date.now()}`;
  const serviceName = `E2E Options ${Date.now()}`;

  await options.clickNewConfig();
  await options.fillConfigForm({
    id: serviceId,
    name: serviceName,
    urlPatternsText: "https://example.com/kansu-e2e/*",
    observeRootSelector: "#feed",
    itemSelector: ".item",
    uniqueKeyField: "title",
    fieldName: "title",
    fieldSelector: ".title",
  });
  await options.clickSave();

  await expect(page.getByText(serviceName)).toBeVisible();

  await options.clickDeleteByName(serviceName);
  await options.confirmDelete();
  await expect(page.getByText(serviceName)).toHaveCount(0);
});

test("Options: 既存設定を編集して保存できる", async ({ page, extensionId }) => {
  const options = await openOptionsPage(page, extensionId);
  const serviceId = `service-e2e-options-edit-${Date.now()}`;
  const serviceName = `E2E Options Edit ${Date.now()}`;
  const updatedName = `${serviceName}（更新）`;

  await options.clickNewConfig();
  await options.fillConfigForm({
    id: serviceId,
    name: serviceName,
    urlPatternsText: "https://example.com/kansu-e2e-edit/*",
    observeRootSelector: "#feed",
    itemSelector: ".item",
    uniqueKeyField: "title",
    fieldName: "title",
    fieldSelector: ".title",
  });
  await options.clickSave();
  await expect(page.getByText(serviceName)).toBeVisible();

  await options.clickEditByName(serviceName);
  await page.fill("#config-name", updatedName);
  await options.clickSave();
  await expect(page.getByText(updatedName)).toBeVisible();
  await expect(page.getByText(serviceName, { exact: true })).toHaveCount(0);

  await options.clickDeleteByName(updatedName);
  await options.confirmDelete();
  await expect(page.getByText(updatedName)).toHaveCount(0);
});

// Phase 5: `data/export` で得た JSON をそのまま `data/import` し、設定が復元されること（AC-05 相当）
test("Options: JSON のエクスポートとインポートができる", async ({ page, extensionId }) => {
  const options = await openOptionsPage(page, extensionId);
  const serviceId = `service-e2e-import-export-${Date.now()}`;
  const serviceName = `E2E ImportExport ${Date.now()}`;

  await options.clickNewConfig();
  await options.fillConfigForm({
    id: serviceId,
    name: serviceName,
    urlPatternsText: "https://example.com/kansu-e2e-import/*",
    observeRootSelector: "#feed",
    itemSelector: ".item",
    uniqueKeyField: "title",
    fieldName: "title",
    fieldSelector: ".title",
  });
  await options.clickSave();
  await expect(page.getByText(serviceName)).toBeVisible();

  await options.openGlobalSettingsTab();
  const downloadPromise = page.waitForEvent("download", { timeout: E2E_STEP_TIMEOUT_MS });
  await options.clickExportServiceData();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  const exportedText = await readFile(downloadPath as string, "utf8");
  const exportedPayload = JSON.parse(exportedText) as {
    service: { id: string; name: string };
  };
  expect(exportedPayload.service.id).toBe(serviceId);
  expect(exportedPayload.service.name).toBe(serviceName);

  await options.openServiceSettingsTab();
  await options.clickDeleteByName(serviceName);
  await options.confirmDelete();
  await expect(page.getByText(serviceName)).toHaveCount(0);

  await options.openGlobalSettingsTab();
  await options.setImportJsonFile({
    name: `${serviceId}.json`,
    mimeType: "application/json",
    buffer: Buffer.from(exportedText),
  });
  await options.clickImportServiceData();
  await expect(page.getByText(/インポートしました/)).toBeVisible({
    timeout: E2E_BACKGROUND_SYNC_TIMEOUT_MS,
  });

  await options.openServiceSettingsTab();
  await expect(page.getByText(serviceName)).toBeVisible();
});

test("抽出方法の説明と正規表現欄が選択に連動し、追加した項目を削除できる", async ({
  page,
  extensionId,
}) => {
  const options = await openOptionsPage(page, extensionId);
  await options.clickNewConfig();
  const editor = page.getByRole("region", { name: "抽出フィールド" });
  await editor.getByRole("button", { name: "フィールドを追加" }).click();
  const second = editor.getByRole("group", { name: "フィールド 2", exact: true });
  await expect(second.getByText(/選択した要素の文字/)).toBeVisible();
  await second.getByLabel("フィールド名").fill("価格");
  for (const [name, help] of [
    ["リンク URL", "href"],
    ["画像 URL", "src"],
    ["正規表現", "一致した部分"],
  ] as const) {
    await second.getByLabel("抽出方法").click();
    await page.getByRole("option", { name, exact: true }).click();
    await expect(second.getByText(help, { exact: false })).toBeVisible();
  }
  await second.getByLabel("正規表現パターン").fill("([0-9]+)円");
  await expect(second.getByLabel("フィールド名")).toHaveValue("価格");
  await second.getByRole("button", { name: "このフィールドを削除" }).click();
  await expect(second).toHaveCount(0);
  await expect(editor.getByRole("button", { name: "このフィールドを削除" })).toBeDisabled();
});
