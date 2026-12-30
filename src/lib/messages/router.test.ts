import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/createTestDb";
import { SUPPORTED_SCHEMA_VERSION } from "@/lib/import-export/schemaVersion";
import { RecordRepository, ServiceConfigRepository } from "@/lib/repositories";
import { createTutorialConfig, tutorialId, tutorialUrl } from "@/lib/tutorial";
import { createNotificationSettings } from "@/lib/types";
import { MessageRouter } from "./router";

const createTestRouter = () => {
  const db = createTestDb();
  return {
    db,
    router: new MessageRouter({
      serviceConfigRepository: new ServiceConfigRepository(db),
      recordRepository: new RecordRepository(db),
    }),
  };
};

const serviceConfigPayload = {
  id: "service-1",
  name: "Example",
  urlPatterns: ["*://example.com/*"],
  observeRootSelector: "body",
  itemSelector: ".item",
  uniqueKeyField: "id",
  fieldRules: [
    { name: "id", selector: ".id", type: "text" as const },
    { name: "title", selector: ".title", type: "text" as const },
  ],
  enabled: true,
  notificationSettings: createNotificationSettings(),
  updatedAt: new Date().toISOString(),
};

const createImportPayload = (schemaVersion = SUPPORTED_SCHEMA_VERSION) => ({
  schemaVersion,
  service: serviceConfigPayload,
  records: [
    {
      serviceId: "service-1",
      uniqueKey: "r1",
      extractedAt: new Date().toISOString(),
      fieldValues: {
        id: { raw: "r1", normalized: "r1" },
        title: { raw: "imported title", normalized: "imported title" },
      },
    },
    {
      serviceId: "service-1",
      uniqueKey: "r2",
      extractedAt: new Date().toISOString(),
      fieldValues: {
        id: { raw: "r2", normalized: "r2" },
        title: { raw: "imported title 2", normalized: "imported title 2" },
      },
    },
  ],
  meta: {
    exportedAt: new Date().toISOString(),
  },
});

describe("メッセージルータ", () => {
  it("体験用の設定は要求されたときだけ追加し、同時に開始しても重複しない", async () => {
    const { db, router } = createTestRouter();
    expect(await db.serviceConfigs.count()).toBe(0);
    const request = { type: "configs/prepareTutorial" };
    const replies = await Promise.all([router.handleRaw(request), router.handleRaw(request)]);
    expect(replies.every((reply) => reply.ok)).toBe(true);
    expect(await db.serviceConfigs.count()).toBe(1);
    expect(await db.serviceConfigs.get(tutorialId)).toMatchObject({
      enabled: true,
      urlPatterns: [tutorialUrl],
    });
  });

  it.each([{ enabled: false }, { urlPatterns: ["https://example.org/*"] }])(
    "体験開始時に既存の無効設定や別の URL を変更しない %o",
    async (override) => {
      const { db, router } = createTestRouter();
      const original = { ...createTutorialConfig(), ...override, name: "変更済み" };
      await db.serviceConfigs.add(original);
      expect(await router.handleRaw({ type: "configs/prepareTutorial" })).toMatchObject({
        ok: false,
        error: { code: "TUTORIAL_CONFIG_CONFLICT" },
      });
      expect(await db.serviceConfigs.get(tutorialId)).toEqual(original);
    },
  );

  it("未知の type ではバリデーションエラーを返す", async () => {
    const { router } = createTestRouter();

    const response = await router.handleRaw({
      type: "unknown/type",
    });

    expect(response.ok).toBe(false);
    if (!response.ok) {
      expect(response.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("設定の保存と一覧取得を処理できる", async () => {
    const { router } = createTestRouter();

    const saveResponse = await router.handleRaw({
      type: "configs/save",
      payload: serviceConfigPayload,
    });
    expect(saveResponse.ok).toBe(true);

    const listResponse = await router.handleRaw({ type: "configs/list" });
    expect(listResponse.ok).toBe(true);
    if (listResponse.ok) {
      const data = listResponse.data as { configs: Array<{ id: string }> };
      expect(data.configs).toHaveLength(1);
      expect(data.configs[0]?.id).toBe("service-1");
    }
  });

  it("設定削除（関連レコード削除あり）を処理できる", async () => {
    const { router } = createTestRouter();

    await router.handleRaw({
      type: "configs/save",
      payload: serviceConfigPayload,
    });
    await router.handleRaw({
      type: "records/bulkUpsert",
      payload: {
        records: [
          {
            serviceId: "service-1",
            uniqueKey: "r1",
            extractedAt: new Date().toISOString(),
            fieldValues: {
              id: { raw: "r1", normalized: "r1" },
              title: { raw: "Title 1", normalized: "title 1" },
            },
          },
        ],
      },
    });

    const deleteResponse = await router.handleRaw({
      type: "configs/delete",
      payload: { id: "service-1", deleteRecords: true },
    });
    expect(deleteResponse.ok).toBe(true);
    if (deleteResponse.ok) {
      expect(deleteResponse.data).toEqual({ configId: "service-1", deletedRecords: 1 });
    }

    const listResponse = await router.handleRaw({ type: "configs/list" });
    expect(listResponse.ok).toBe(true);
    if (listResponse.ok) {
      const data = listResponse.data as { configs: Array<{ id: string }> };
      expect(data.configs).toHaveLength(0);
    }

    const searchResponse = await router.handleRaw({
      type: "records/search",
      payload: {
        serviceId: "service-1",
        keyword: "",
        targetFieldNames: ["title"],
        sortBy: "title",
        sortOrder: "asc",
        page: 1,
        pageSize: 10,
      },
    });
    expect(searchResponse.ok).toBe(true);
    if (searchResponse.ok) {
      const data = searchResponse.data as { total: number };
      expect(data.total).toBe(0);
    }
  });

  it("一括 upsert と検索を処理できる", async () => {
    const { router } = createTestRouter();

    await router.handleRaw({
      type: "configs/save",
      payload: serviceConfigPayload,
    });

    const upsertResponse = await router.handleRaw({
      type: "records/bulkUpsert",
      payload: {
        records: [
          {
            serviceId: "service-1",
            uniqueKey: "r1",
            extractedAt: new Date().toISOString(),
            fieldValues: {
              id: { raw: "r1", normalized: "r1" },
              title: { raw: "Title 1", normalized: "title 1" },
            },
          },
        ],
      },
    });

    expect(upsertResponse.ok).toBe(true);

    const searchResponse = await router.handleRaw({
      type: "records/search",
      payload: {
        serviceId: "service-1",
        keyword: "title",
        targetFieldNames: ["title"],
        sortBy: "title",
        sortOrder: "asc",
        page: 1,
        pageSize: 10,
      },
    });

    expect(searchResponse.ok).toBe(true);
    if (searchResponse.ok) {
      const data = searchResponse.data as {
        total: number;
        records: Array<{ uniqueKey: string }>;
      };
      expect(data.total).toBe(1);
      expect(data.records[0]?.uniqueKey).toBe("r1");
    }
  });

  it("サービス別保存件数を返せる", async () => {
    const { router } = createTestRouter();

    await router.handleRaw({
      type: "configs/save",
      payload: serviceConfigPayload,
    });
    await router.handleRaw({
      type: "records/bulkUpsert",
      payload: {
        records: [
          {
            serviceId: "service-1",
            uniqueKey: "r1",
            extractedAt: new Date().toISOString(),
            fieldValues: {
              id: { raw: "r1", normalized: "r1" },
              title: { raw: "Title 1", normalized: "title 1" },
            },
          },
          {
            serviceId: "service-1",
            uniqueKey: "r2",
            extractedAt: new Date().toISOString(),
            fieldValues: {
              id: { raw: "r2", normalized: "r2" },
              title: { raw: "Title 2", normalized: "title 2" },
            },
          },
        ],
      },
    });

    const countResponse = await router.handleRaw({
      type: "records/countByServiceId",
      payload: { serviceId: "service-1" },
    });
    expect(countResponse.ok).toBe(true);
    if (countResponse.ok) {
      expect(countResponse.data).toEqual({ count: 2 });
    }
  });

  it("records/countsByService でサービス別件数をまとめて返せる", async () => {
    const { router } = createTestRouter();

    await router.handleRaw({
      type: "records/bulkUpsert",
      payload: {
        records: [
          {
            serviceId: "svc-a",
            uniqueKey: "a1",
            extractedAt: new Date().toISOString(),
            fieldValues: {
              id: { raw: "a1", normalized: "a1" },
              title: { raw: "T1", normalized: "t1" },
            },
          },
          {
            serviceId: "svc-a",
            uniqueKey: "a2",
            extractedAt: new Date().toISOString(),
            fieldValues: {
              id: { raw: "a2", normalized: "a2" },
              title: { raw: "T2", normalized: "t2" },
            },
          },
          {
            serviceId: "svc-b",
            uniqueKey: "b1",
            extractedAt: new Date().toISOString(),
            fieldValues: {
              id: { raw: "b1", normalized: "b1" },
              title: { raw: "T3", normalized: "t3" },
            },
          },
        ],
      },
    });

    const summaryResponse = await router.handleRaw({
      type: "records/countsByService",
    });
    expect(summaryResponse.ok).toBe(true);
    if (summaryResponse.ok) {
      expect(summaryResponse.data).toEqual({
        countsByServiceId: { "svc-a": 2, "svc-b": 1 },
      });
    }
  });

  it("サービス単位エクスポートを処理できる", async () => {
    const { router } = createTestRouter();

    await router.handleRaw({
      type: "configs/save",
      payload: serviceConfigPayload,
    });
    await router.handleRaw({
      type: "records/bulkUpsert",
      payload: {
        records: [
          {
            serviceId: "service-1",
            uniqueKey: "r1",
            extractedAt: new Date().toISOString(),
            fieldValues: {
              id: { raw: "r1", normalized: "r1" },
              title: { raw: "Title 1", normalized: "title 1" },
            },
          },
        ],
      },
    });

    const exportResponse = await router.handleRaw({
      type: "data/export",
      payload: { serviceId: "service-1" },
    });
    expect(exportResponse.ok).toBe(true);
    if (exportResponse.ok) {
      const data = exportResponse.data as {
        schemaVersion: number;
        service: { id: string };
        records: Array<{ uniqueKey: string }>;
      };
      expect(data.schemaVersion).toBe(SUPPORTED_SCHEMA_VERSION);
      expect(data.service.id).toBe("service-1");
      expect(data.records).toHaveLength(1);
      expect(data.records[0]?.uniqueKey).toBe("r1");
    }
  });

  it("インポートで upsert 集計を返せる", async () => {
    const { router } = createTestRouter();

    await router.handleRaw({
      type: "configs/save",
      payload: serviceConfigPayload,
    });
    await router.handleRaw({
      type: "records/bulkUpsert",
      payload: {
        records: [
          {
            serviceId: "service-1",
            uniqueKey: "r1",
            extractedAt: new Date().toISOString(),
            fieldValues: {
              id: { raw: "r1", normalized: "r1" },
              title: { raw: "before import", normalized: "before import" },
            },
          },
        ],
      },
    });

    const importResponse = await router.handleRaw({
      type: "data/import",
      payload: createImportPayload(),
    });
    expect(importResponse.ok).toBe(true);
    if (importResponse.ok) {
      expect(importResponse.data).toEqual({
        serviceId: "service-1",
        imported: 2,
        created: 1,
        updated: 1,
      });
    }
  });

  it("他サービスのレコードが混じったインポートは設定も全レコードも変更しない", async () => {
    const { db, router } = createTestRouter();
    const payload = createImportPayload();
    const other = payload.records[1];
    if (!other) throw new Error("2件目のデータが必要です");
    other.serviceId = "service-2";
    const config = { ...payload.service, name: "変更前" };
    const original = {
      ...other,
      fieldValues: { title: { raw: "保存済み", normalized: "保存済み" } },
    };
    await db.serviceConfigs.add(config);
    await db.records.add(original);
    const response = await router.handleRaw({ type: "data/import", payload });
    expect(response).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        details: [{ field: "message.payload.importPayload.records[1].serviceId" }],
      },
    });
    expect(await db.serviceConfigs.toArray()).toEqual([config]);
    expect(await db.records.toArray()).toEqual([original]);
  });

  it("レコードの書き込みに失敗したらインポート中の設定変更も取り消す", async () => {
    const { db, router } = createTestRouter();
    const payload = createImportPayload();
    const original = { ...payload.service, name: "変更前" };
    await db.serviceConfigs.add(original);
    db.records.hook("creating", (_key, record) => {
      if (record.uniqueKey === "r2") throw new Error("書き込み失敗");
    });
    await expect(router.handleRaw({ type: "data/import", payload })).rejects.toThrow(
      "書き込み失敗",
    );
    expect(await db.serviceConfigs.toArray()).toEqual([original]);
    expect(await db.records.count()).toBe(0);
  });

  it("非対応 schemaVersion では専用エラーを返す", async () => {
    const { router } = createTestRouter();
    const response = await router.handleRaw({
      type: "data/import",
      payload: createImportPayload(SUPPORTED_SCHEMA_VERSION + 1),
    });

    expect(response.ok).toBe(false);
    if (!response.ok) {
      expect(response.error.code).toBe("UNSUPPORTED_SCHEMA_VERSION");
    }
  });
});
