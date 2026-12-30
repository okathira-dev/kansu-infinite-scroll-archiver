import { describe, expect, it } from "vitest";
import { SUPPORTED_SCHEMA_VERSION } from "@/lib/import-export/schemaVersion";
import { createNotificationSettings } from "@/lib/types";
import {
  validateBulkUpsertPayload,
  validateConfigDeletePayload,
  validateImportPayload,
  validateRecordCountByServicePayload,
  validateSearchQuery,
  validateServiceConfig,
} from "./validation";

const validServiceConfig = {
  id: "service-1",
  name: "Example Service",
  urlPatterns: ["*://example.com/*"],
  observeRootSelector: "body",
  itemSelector: ".item",
  uniqueKeyField: "id",
  fieldRules: [
    {
      name: "id",
      selector: ".id",
      type: "text" as const,
    },
    {
      name: "title",
      selector: ".title",
      type: "text" as const,
    },
  ],
  enabled: true,
  notificationSettings: createNotificationSettings(),
  updatedAt: new Date().toISOString(),
};

describe("サービス設定バリデーション", () => {
  it("有効な設定を受け入れる", () => {
    const result = validateServiceConfig(validServiceConfig);
    expect(result.ok).toBe(true);
  });

  it.each([
    [undefined, "notificationSettings"],
    [{ badge: {}, toast: {} }, "notificationSettings.toast.enabled"],
    [
      { badge: { showMonitoringIndicator: "yes" } },
      "notificationSettings.badge.showMonitoringIndicator",
    ],
  ])("通知設定が欠落または不正なら該当箇所を返す（%j）", (notificationSettings, field) => {
    const result = validateServiceConfig({ ...validServiceConfig, notificationSettings });
    expect(result).toMatchObject({
      ok: false,
      errors: expect.arrayContaining([
        expect.objectContaining({ field: `serviceConfig.${field}` }),
      ]),
    });
  });

  it("uniqueKeyField が fieldRules に存在しない場合は拒否する", () => {
    const result = validateServiceConfig({
      ...validServiceConfig,
      uniqueKeyField: "unknown",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((error) => error.field.includes("uniqueKeyField"))).toBe(true);
    }
  });

  it("regex 型で有効なパターンを受け入れる", () => {
    const result = validateServiceConfig({
      ...validServiceConfig,
      fieldRules: [
        {
          name: "id",
          selector: ".id",
          type: "text" as const,
        },
        {
          name: "digits",
          selector: ".title",
          type: "regex" as const,
          regex: "(\\d+)",
        },
      ],
    });
    expect(result.ok).toBe(true);
  });

  it("regex 型で regex が未指定の場合は拒否する", () => {
    const result = validateServiceConfig({
      ...validServiceConfig,
      fieldRules: [
        {
          name: "id",
          selector: ".id",
          type: "text" as const,
        },
        {
          name: "digits",
          selector: ".title",
          type: "regex" as const,
        },
      ],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(
        result.errors.some((error) => error.field.includes("serviceConfig.fieldRules[1].regex")),
      ).toBe(true);
    }
  });

  it("regex 型で不正なパターンを拒否する", () => {
    const result = validateServiceConfig({
      ...validServiceConfig,
      fieldRules: [
        {
          name: "id",
          selector: ".id",
          type: "text" as const,
        },
        {
          name: "digits",
          selector: ".title",
          type: "regex" as const,
          regex: "(",
        },
      ],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(
        result.errors.some((error) => error.field.includes("serviceConfig.fieldRules[1].regex")),
      ).toBe(true);
    }
  });
});

describe("サービス別件数ペイロードバリデーション", () => {
  it("有効な serviceId を受け入れる", () => {
    const result = validateRecordCountByServicePayload({ serviceId: "service-1" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.serviceId).toBe("service-1");
    }
  });

  it("空の serviceId を拒否する", () => {
    const result = validateRecordCountByServicePayload({ serviceId: "" });
    expect(result.ok).toBe(false);
  });
});

describe("検索クエリバリデーション", () => {
  it("有効な検索クエリを受け入れる", () => {
    const result = validateSearchQuery({
      serviceId: "service-1",
      keyword: "abc",
      targetFieldNames: ["title"],
      sortBy: "title",
      sortOrder: "asc",
      page: 1,
      pageSize: 20,
    });

    expect(result.ok).toBe(true);
  });

  it("無効な sortOrder を拒否する", () => {
    const result = validateSearchQuery({
      serviceId: "service-1",
      keyword: "abc",
      targetFieldNames: ["title"],
      sortBy: "title",
      sortOrder: "up",
      page: 1,
      pageSize: 20,
    });

    expect(result.ok).toBe(false);
  });
});

describe("一括 upsert ペイロードバリデーション", () => {
  it("不正な records ペイロードを拒否する", () => {
    const result = validateBulkUpsertPayload({ records: [{ serviceId: "s1" }] });
    expect(result.ok).toBe(false);
  });
});

describe("インポートペイロードバリデーション", () => {
  const payload = {
    schemaVersion: SUPPORTED_SCHEMA_VERSION,
    service: validServiceConfig,
    records: [],
    meta: { exportedAt: "2026-12-01T00:00:00.000Z" },
  };

  it("レコードのない設定も取り込める", () => {
    expect(validateImportPayload(payload)).toEqual({ ok: true, data: payload });
  });

  it.each([SUPPORTED_SCHEMA_VERSION - 1, SUPPORTED_SCHEMA_VERSION + 1])(
    "非対応の形式 %i は専用コードで拒否する",
    (schemaVersion) => {
      expect(validateImportPayload({ ...payload, schemaVersion })).toMatchObject({
        ok: false,
        errors: [{ field: "importPayload.schemaVersion", code: "UNSUPPORTED_SCHEMA_VERSION" }],
      });
    },
  );
});

describe("設定削除ペイロードバリデーション", () => {
  it("有効な削除ペイロードを受け入れる", () => {
    const result = validateConfigDeletePayload({
      id: "service-1",
      deleteRecords: true,
    });
    expect(result.ok).toBe(true);
  });

  it("id が空文字の場合は拒否する", () => {
    const result = validateConfigDeletePayload({
      id: "",
    });
    expect(result.ok).toBe(false);
  });
});
