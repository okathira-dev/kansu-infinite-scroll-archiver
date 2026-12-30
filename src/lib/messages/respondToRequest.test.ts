import { expect, it, vi } from "vitest";
import { respondToRequest } from "./respondToRequest";

it("保存後のバッジ更新に失敗しても保存成功の応答は一度だけ返す", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const reply = vi.fn();
  const response = { ok: true, data: { processed: 1 } } as const;
  try {
    await respondToRequest(Promise.resolve(response), reply, async () => {
      throw new Error("バッジ更新失敗");
    });
    expect(reply.mock.calls).toEqual([[response]]);
    expect(warn).toHaveBeenCalledOnce();
  } finally {
    warn.mockRestore();
  }
});

it("保存が失敗したらエラーを一度だけ返し、表示更新は実行しない", async () => {
  const reply = vi.fn(),
    update = vi.fn();
  await respondToRequest(Promise.reject(new Error("保存失敗")), reply, update);
  expect(reply).toHaveBeenCalledOnce();
  expect(reply.mock.calls[0]?.[0]).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } });
  expect(update).not.toHaveBeenCalled();
});
