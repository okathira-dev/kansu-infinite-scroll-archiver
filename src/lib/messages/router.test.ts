import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/createTestDb";
import { SUPPORTED_SCHEMA_VERSION } from "@/lib/import-export/schemaVersion";
import { RecordRepository, ServiceConfigRepository } from "@/lib/repositories";
import { createTutorialConfig, tutorials } from "@/lib/tutorial";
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
    const request = { type: "configs/prepareTutorial", payload: "books" };
    const replies = await Promise.all([router.handleRaw(request), router.handleRaw(request)]);
    expect(replies.every((reply) => reply.ok)).toBe(true);
    expect(await db.serviceConfigs.count()).toBe(1);
    expect(await db.serviceConfigs.get("kansu-tutorial-books")).toMatchObject({
      enabled: true,
      urlPatterns: [tutorials.books.url],
    });
  });

  it.each([{ enabled: false }, { urlPatterns: ["https://example.org/*"] }])(
    "体験開始時に既存の無効設定や別の URL を変更しない %o",
    async (override) => {
      const { db, router } = createTestRouter();
      const original = { ...createTutorialConfig("books"), ...override, name: "変更済み" };
      await db.serviceConfigs.add(original);
      expect(
        await router.handleRaw({ type: "configs/prepareTutorial", payload: "books" }),
      ).toMatchObject({
        ok: false,
        error: { code: "TUTORIAL_CONFIG_CONFLICT" },
      });
      expect(await db.serviceConfigs.get("kansu-tutorial-books")).toEqual(original);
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
    const { db, router } = createTestRouter();
    await db.serviceConfigs.bulkAdd(
      ["svc-a", "svc-b"].map((id) => ({ ...serviceConfigPayload, id })),
    );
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

  it.each(["無効化", "削除"])(
    "%s 後に届いた保存要求は拒否し、他サービスは保存する",
    async (action) => {
      const { db, router } = createTestRouter();
      const { service, records } = createImportPayload();
      const other = { ...service, id: "other" };
      await db.serviceConfigs.bulkAdd([service, other]);
      if (action === "無効化") {
        await router.handleRaw({ type: "configs/save", payload: { ...service, enabled: false } });
      } else {
        await router.handleRaw({
          type: "configs/delete",
          payload: { id: service.id, deleteRecords: true },
        });
      }
      const save = (serviceId: string) =>
        router.handleRaw({
          type: "records/bulkUpsert",
          payload: { records: records.map((record) => ({ ...record, serviceId })) },
        });
      expect(await save(service.id)).toMatchObject({
        ok: false,
        error: { code: "MONITORING_STOPPED" },
      });
      expect(await save(other.id)).toMatchObject({ ok: true, data: { created: 2 } });
      expect((await db.records.toArray()).map((r) => r.serviceId)).toEqual(["other", "other"]);
    },
  );

  it("連動削除に失敗したら設定と保存データを戻し、再試行で対象だけを削除する", async () => {
    const { db, router } = createTestRouter();
    const { service, records } = createImportPayload();
    await db.serviceConfigs.add(service);
    await db.records.bulkAdd([...records, ...records.map((r) => ({ ...r, serviceId: "other" }))]);
    const fail = () => {
      throw new Error("削除失敗");
    };
    db.records.hook("deleting", fail);
    const request = { type: "configs/delete", payload: { id: service.id, deleteRecords: true } };
    await expect(router.handleRaw(request)).rejects.toThrow("削除失敗");
    expect(await db.serviceConfigs.get(service.id)).toEqual(service);
    expect(await db.records.count()).toBe(4);
    db.records.hook("deleting").unsubscribe(fail);
    expect(await router.handleRaw(request)).toMatchObject({
      ok: true,
      data: { deletedRecords: 2 },
    });
    expect((await db.records.toArray()).map((r) => r.serviceId)).toEqual(["other", "other"]);
  });

  it("設定だけを削除した場合はレコードを残す", async () => {
    const { db, router } = createTestRouter();
    const { service, records } = createImportPayload();
    await db.serviceConfigs.add(service);
    await db.records.bulkAdd(records);
    expect(
      await router.handleRaw({ type: "configs/delete", payload: { id: service.id } }),
    ).toMatchObject({ ok: true, data: { deletedRecords: 0 } });
    expect(await db.serviceConfigs.count()).toBe(0);
    expect(await db.records.toArray()).toEqual(records);
  });

  it("インポート後はファイル内の検索値にかかわらず表示値を正規化して検索する", async () => {
    const { router } = createTestRouter();
    const payload = createImportPayload();
    payload.records = payload.records.map((record) => ({
      ...record,
      fieldValues: { ...record.fieldValues, title: { raw: "青い　ホン", normalized: "赤い本" } },
    }));
    expect(await router.handleRaw({ type: "data/import", payload })).toMatchObject({ ok: true });
    const search = (keyword: string, target = "title") =>
      router.handleRaw({
        type: "records/search",
        payload: {
          serviceId: payload.service.id,
          keyword,
          targetFieldNames: [target],
          sortBy: "title",
          sortOrder: "asc",
          page: 1,
          pageSize: 10,
        },
      });
    expect(await search("青い ほん")).toMatchObject({ ok: true, data: { total: 2 } });
    expect(await search("赤い本")).toMatchObject({ ok: true, data: { total: 0 } });
    expect(await search("青い ほん", "id")).toMatchObject({ ok: true, data: { total: 0 } });
  });

  it.each([
    [{ observeRootSelector: "[" }, "observeRootSelector"],
    [{ itemSelector: "div >" }, "itemSelector"],
    [{ fieldRules: [{ name: "id", type: "text", selector: "div..x" }] }, "fieldRules[0].selector"],
    [
      {
        fieldRules: [
          ...serviceConfigPayload.fieldRules,
          { name: "id", type: "text", selector: ".extra" },
        ],
      },
      "fieldRules[2].name",
    ],
  ] as const)("設定保存と取り込みで不正な入力を拒否する（%j）", async (change, field) => {
    const { db, router } = createTestRouter();
    const service = { ...serviceConfigPayload, ...change };
    for (const request of [
      { type: "configs/save", payload: service },
      { type: "data/import", payload: { ...createImportPayload(), service } },
    ]) {
      expect(await router.handleRaw(request)).toMatchObject({
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          details: expect.arrayContaining([
            expect.objectContaining({ field: expect.stringContaining(field) }),
          ]),
        },
      });
    }
    expect(await db.serviceConfigs.count()).toBe(0);
    expect(await db.records.count()).toBe(0);
  });
});
