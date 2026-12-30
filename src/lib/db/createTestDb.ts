import Dexie from "dexie";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { onTestFinished } from "vitest";
import { KansuDb } from "./kansuDb";

// テストごとに独立した DB を用意し、検証に失敗しても後始末する。
Dexie.dependencies.indexedDB = new IDBFactory();
Dexie.dependencies.IDBKeyRange = IDBKeyRange;

export const createTestDb = () => {
  const db = new KansuDb(`kansu-test-${crypto.randomUUID()}`);
  onTestFinished(() => db.delete());
  return db;
};
