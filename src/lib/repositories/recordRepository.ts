import type { KansuDb } from "@/lib/db";
import { normalizeForSearch } from "@/lib/search/textNormalization";
import type {
  ExtractedRecord,
  ImportPayload,
  ImportResult,
  SearchQuery,
  SearchResult,
} from "@/lib/types";

/** bulk upsert 実行結果。 */
export interface BulkUpsertResult {
  processed: number;
  created: number;
  updated: number;
}

const collator = new Intl.Collator("ja", { numeric: true, sensitivity: "base" });

/** レコード保存・検索に関する永続化アクセスをまとめる。 */
export class RecordRepository {
  constructor(private readonly db: KansuDb) {}

  async bulkUpsert(records: ExtractedRecord[]): Promise<BulkUpsertResult> {
    return this.db.transaction("rw", this.db.records, () => this.writeRecords(records));
  }

  async search(query: SearchQuery): Promise<SearchResult> {
    const candidates = await this.db.records.where("serviceId").equals(query.serviceId).toArray();
    const needle = normalizeForSearch(query.keyword);
    const filtered =
      needle.length === 0
        ? candidates
        : candidates.filter((record) =>
            query.targetFieldNames.some((fieldName) =>
              record.fieldValues[fieldName]?.normalized.includes(needle),
            ),
          );

    const sorted = [...filtered].sort((left, right) => {
      const leftValue = left.fieldValues[query.sortBy]?.raw ?? "";
      const rightValue = right.fieldValues[query.sortBy]?.raw ?? "";
      const order = collator.compare(leftValue, rightValue);
      return query.sortOrder === "asc" ? order : -order;
    });

    const startIndex = (query.page - 1) * query.pageSize;
    return {
      records: sorted.slice(startIndex, startIndex + query.pageSize),
      total: sorted.length,
    };
  }

  async listByServiceId(serviceId: string): Promise<ExtractedRecord[]> {
    return this.db.records.where("serviceId").equals(serviceId).toArray();
  }

  /** サービス ID に紐づく保存済みレコード件数（IndexedDB 上の実数）。 */
  async countByServiceId(serviceId: string): Promise<number> {
    return this.db.records.where("serviceId").equals(serviceId).count();
  }

  /**
   * 全レコードを走査し、サービス ID ごとの件数を集計する（設定画面の一覧用）。
   *
   * 件数が多いと時間がかかるが、メッセージ 1 回でまとめて取得できる。
   */
  async countAllByServiceId(): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    await this.db.records.each((record) => {
      const id = record.serviceId;
      counts[id] = (counts[id] ?? 0) + 1;
    });
    return counts;
  }

  async deleteByServiceId(serviceId: string): Promise<number> {
    return this.db.records.where("serviceId").equals(serviceId).delete();
  }

  /**
   * 検証済み `ImportPayload` を 1 トランザクションで反映（`NFR-12`）。
   * 設定は上書き put、レコードは `bulkPut` で upsert。件数は `FR-42` 通知用に集計する。
   */
  async importPayload(payload: ImportPayload): Promise<ImportResult> {
    const summary = await this.db.transaction(
      "rw",
      this.db.serviceConfigs,
      this.db.records,
      async () => {
        await this.db.serviceConfigs.put(payload.service);
        return this.writeRecords(payload.records);
      },
    );

    return {
      serviceId: payload.service.id,
      imported: payload.records.length,
      created: summary.created,
      updated: summary.updated,
    };
  }

  /** 呼び出し元のトランザクションで、保存前の件数判定と書き込みをまとめる。 */
  private async writeRecords(records: ExtractedRecord[]): Promise<BulkUpsertResult> {
    const keys = records.map(({ serviceId, uniqueKey }): [string, string] => [
      serviceId,
      uniqueKey,
    ]);
    const existing = await this.db.records.bulkGet(keys);
    const createdKeys = new Set<string>();
    // bulkGet は入力と同じ順序。未登録キーがバッチ内に複数回現れたら最初の1件だけ新規。
    keys.forEach((key, index) => {
      if (!existing[index]) createdKeys.add(JSON.stringify(key));
    });
    await this.db.records.bulkPut(records);
    const created = createdKeys.size;
    return { processed: records.length, created, updated: records.length - created };
  }
}
