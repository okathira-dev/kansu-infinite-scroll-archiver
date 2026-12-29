type Viewport = { width: number; height: number };
export type PanelRect = Viewport & { left: number; top: number };
export type Handle = "move" | "left" | "right" | "top" | "bottom" | "corner";

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** 操作辺の反対側を固定する。狭い画面では最小寸法よりビューポートを優先する。 */
export function adjustPanel(
  rect: PanelRect,
  viewport: Viewport,
  handle: Handle = "move",
  dx = 0,
  dy = 0,
): PanelRect {
  const minWidth = Math.min(320, viewport.width);
  const minHeight = Math.min(180, viewport.height);
  let width = clamp(rect.width, minWidth, viewport.width);
  let height = clamp(rect.height, minHeight, viewport.height);
  let left = clamp(rect.left, 0, viewport.width - width);
  let top = clamp(rect.top, 0, viewport.height - height);
  if (handle === "move") {
    left = clamp(left + dx, 0, viewport.width - width);
    top = clamp(top + dy, 0, viewport.height - height);
  }
  if (handle === "left") {
    const right = left + width;
    left = clamp(left + dx, 0, right - minWidth);
    width = right - left;
  }
  if (handle === "top") {
    const bottom = top + height;
    top = clamp(top + dy, 0, bottom - minHeight);
    height = bottom - top;
  }
  if (handle === "right" || handle === "corner")
    width = clamp(width + dx, minWidth, viewport.width - left);
  if (handle === "bottom" || handle === "corner")
    height = clamp(height + dy, minHeight, viewport.height - top);
  return { left, top, width, height };
}
