import type { Page } from "@playwright/test";
import { E2E_STEP_TIMEOUT_MS } from "../constants";

/** Options ページの共通操作。タブ切替・JSON I/O は Phase 5 の E2E 向け。 */
export async function openOptionsPage(page: Page, extensionId: string) {
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await page.waitForSelector("text=Kansu 設定", { timeout: E2E_STEP_TIMEOUT_MS });

  return {
    clickNewConfig: async () => {
      await page.click("#new-config");
    },
    fillConfigForm: async (params: {
      id: string;
      name: string;
      urlPatternsText: string;
      observeRootSelector: string;
      itemSelector: string;
      uniqueKeyField: string;
      fieldName: string;
      fieldSelector: string;
    }) => {
      await page.fill("#config-name", params.name);
      await page.fill("#config-id", params.id);
      await page.fill("#config-url-patterns", params.urlPatternsText);
      await page.fill("#config-observe-root", params.observeRootSelector);
      await page.fill("#config-item-selector", params.itemSelector);
      const firstRule = page.getByRole("group", { name: "フィールド 1", exact: true });
      await firstRule.getByLabel("フィールド名").fill(params.fieldName);
      await firstRule.getByLabel("CSS セレクター").fill(params.fieldSelector);
      await page.click("#config-unique-key");
      await page.waitForSelector("[data-slot='select-content']:visible", {
        timeout: E2E_STEP_TIMEOUT_MS,
      });
      await page.evaluate((uniqueKeyField) => {
        const options = Array.from(
          document.querySelectorAll<HTMLElement>("[data-slot='select-item']"),
        );
        const visibleOption = options.find((option) => {
          const rect = option.getBoundingClientRect();
          const text = option.textContent ?? "";
          return rect.width > 0 && rect.height > 0 && text.includes(uniqueKeyField);
        });
        visibleOption?.click();
      }, params.uniqueKeyField);
    },
    clickSave: async () => {
      await page.click("#save-config");
    },
    clickEditByName: async (name: string) => {
      const card = page.locator("[data-slot='card']").filter({ hasText: name }).first();
      await card.getByRole("button", { name: "編集" }).click();
    },
    clickDeleteByName: async (name: string) => {
      const card = page.locator("[data-slot='card']").filter({ hasText: name }).first();
      await card.getByRole("button", { name: "削除" }).click();
    },
    confirmDelete: async () => {
      await page.click("#confirm-delete-config");
    },
    openGlobalSettingsTab: async () => {
      await page.getByRole("tab", { name: "アプリ設定" }).click();
    },
    openServiceSettingsTab: async () => {
      await page.getByRole("tab", { name: "サービス設定" }).click();
    },
    clickExportServiceData: async () => {
      await page.click("#export-service-data");
    },
    setImportJsonFile: async (params: { name: string; mimeType: string; buffer: Buffer }) => {
      await page.setInputFiles("#import-json-file", params);
    },
    clickImportServiceData: async () => {
      await page.click("#import-service-data");
    },
  };
}
