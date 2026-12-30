import type { KansuDb } from "@/lib/db";
import type { ServiceConfig } from "@/lib/types";

/** サービス設定の永続化アクセスをまとめる。 */
export class ServiceConfigRepository {
  constructor(private readonly db: KansuDb) {}

  async list(): Promise<ServiceConfig[]> {
    return this.db.serviceConfigs.toArray();
  }

  /** 同じ ID の設定を上書きしないよう、確認と追加を同じトランザクションで行う。 */
  async getOrCreate(config: ServiceConfig): Promise<ServiceConfig> {
    return this.db.transaction("rw", this.db.serviceConfigs, async () => {
      const existing = await this.findById(config.id);
      if (existing) return existing;
      await this.save(config);
      return config;
    });
  }

  async save(config: ServiceConfig): Promise<string> {
    return this.db.serviceConfigs.put(config);
  }

  async findById(id: string): Promise<ServiceConfig | undefined> {
    return this.db.serviceConfigs.get(id);
  }

  /** 連動削除の失敗時は設定も戻し、同じ操作を再試行できるようにする。 */
  async delete(id: string, deleteRecords = false): Promise<number | null> {
    return this.db.transaction("rw", this.db.serviceConfigs, this.db.records, async () => {
      if (!(await this.findById(id))) return null;
      await this.db.serviceConfigs.delete(id);
      return deleteRecords ? this.db.records.where("serviceId").equals(id).delete() : 0;
    });
  }
}
