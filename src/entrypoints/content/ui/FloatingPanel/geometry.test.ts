import { describe, expect, it } from "vitest";
import { adjustPanel } from "./geometry";

const rect = { left: 100, top: 50, width: 500, height: 300 };
const viewport = { width: 800, height: 600 };
describe("ページ内パネルの位置と寸法", () => {
  it("上辺と左辺を縮めても対辺が動かない", () => {
    expect(adjustPanel(rect, viewport, "top", 0, 200)).toEqual({ ...rect, top: 170, height: 180 });
    expect(adjustPanel(rect, viewport, "left", 300)).toEqual({ ...rect, left: 280, width: 320 });
  });
  it("画面端を越える移動と拡大を抑える", () => {
    expect(adjustPanel(rect, viewport, "move", -500, 500)).toEqual({ ...rect, left: 0, top: 300 });
    expect(adjustPanel(rect, viewport, "corner", 500, 500)).toEqual({
      ...rect,
      width: 700,
      height: 550,
    });
  });
  it("最小寸法より狭い画面でも操作部を残す", () => {
    expect(adjustPanel(rect, { width: 280, height: 150 })).toEqual({
      left: 0,
      top: 0,
      width: 280,
      height: 150,
    });
  });
});
