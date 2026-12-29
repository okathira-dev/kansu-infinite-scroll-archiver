// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { parseRequestMessage } from "@/lib/messages";
import { startContentEngine } from "./engine";
import { sampleServiceConfig } from "./fixtures";

afterEach(() => {
  window.dispatchEvent(new Event("pagehide"));
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("初回保存中に追加された項目を、保存完了後にまとめて取り込む", async () => {
  vi.useFakeTimers();
  const config = { ...sampleServiceConfig, urlPatterns: [window.location.href] };
  const feed = document.createElement("div");
  feed.id = "feed";
  document.body.append(feed);
  const append = (id: string) => {
    feed.insertAdjacentHTML("beforeend", `<div class="item"><span class="id">${id}</span></div>`);
  };
  append("a");

  const firstSave = Promise.withResolvers<void>();
  const batches: string[][] = [];
  vi.spyOn(browser.runtime, "sendMessage").mockImplementation(async (request) => {
    const parsed = parseRequestMessage(request);
    if (!parsed.ok) return { ok: false };
    const message = parsed.data;
    if (message.type === "configs/list") return { ok: true, data: { configs: [config] } };
    if (message.type === "records/bulkUpsert") {
      const keys = message.payload.records.map((record) => record.uniqueKey);
      batches.push(keys);
      if (batches.length === 1) await firstSave.promise;
      return { ok: true, data: { processed: keys.length, created: 0, updated: keys.length } };
    }
    return { ok: true, data: { count: 0 } };
  });

  const started = startContentEngine();
  await vi.advanceTimersByTimeAsync(0);
  expect(batches).toEqual([["a"]]);
  append("b");
  append("c");
  await vi.advanceTimersByTimeAsync(500);
  expect(batches).toHaveLength(1);

  firstSave.resolve();
  await started;
  await vi.runAllTimersAsync();
  expect(batches).toEqual([["a"], ["a", "b", "c"]]);
});
