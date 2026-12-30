import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { SelectPortalContainerProvider } from "@/components/ui/select";
import { adjustPanel, type Handle, type PanelRect } from "./geometry";

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });
function initialRect() {
  const { width, height } = viewport();
  const w = Math.min(720, width - 32);
  return adjustPanel(
    { left: width - w - 16, top: 16, width: w, height: Math.min(720, height - 32) },
    viewport(),
  );
}

const edges = { left: "左辺", right: "右辺", top: "上辺", bottom: "下辺", corner: "右下" } as const;
type Drag = { pointerId: number; x: number; y: number; rect: PanelRect };

export function FloatingPanel({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const [rect, setRect] = useState(initialRect);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  const drag = useRef<Drag | null>(null);
  useLayoutEffect(() => {
    if (!layer) return;
    // ページの他の操作を妨げず、ホストの重ね合わせコンテキストの外で描画する。
    layer.showPopover?.();
    const resize = () => setRect((current) => adjustPanel(current, viewport()));
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      if (layer.isConnected) layer.hidePopover?.();
    };
  }, [layer]);

  const controls = (handle: Handle) => ({
    "data-handle": handle,
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.button !== 0 || !event.isPrimary) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, rect };
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      const start = drag.current;
      if (
        !start ||
        event.pointerId !== start.pointerId ||
        !event.currentTarget.hasPointerCapture(event.pointerId)
      )
        return;
      setRect(
        adjustPanel(
          start.rect,
          viewport(),
          handle,
          event.clientX - start.x,
          event.clientY - start.y,
        ),
      );
    },
    onLostPointerCapture() {
      drag.current = null;
    },
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const step = event.shiftKey ? 1 : 16;
      const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
      const dy = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
      if (!dx && !dy) return;
      event.preventDefault();
      setRect((current) => adjustPanel(current, viewport(), handle, dx, dy));
    },
  });

  return (
    <div ref={setLayer} popover="manual" id="kansu-layer">
      <SelectPortalContainerProvider value={layer}>
        <section
          id="kansu-main-panel"
          aria-label="Kansu アーカイブ検索"
          style={rect}
          className="flex flex-col rounded-xl border bg-card font-sans text-card-foreground shadow-xl"
        >
          <div className="flex items-center gap-2 border-b px-4 py-2">
            <button
              type="button"
              className="flex min-w-0 flex-1 cursor-move items-center gap-2 py-1 text-left font-semibold"
              title="ドラッグまたは矢印キーで移動"
              {...controls("move")}
            >
              <span aria-hidden="true" className="text-muted-foreground">
                ⠿
              </span>
              <span className="truncate">Kansu アーカイブ検索</span>
            </button>
            <Button size="sm" variant="outline" id="kansu-close-panel" onClick={onClose}>
              閉じる
            </Button>
          </div>
          <div
            data-archive-scroll=""
            className="min-h-0 flex-1 overflow-auto overscroll-contain p-4"
          >
            {children}
          </div>
          {(Object.keys(edges) as (keyof typeof edges)[]).map((edge) => (
            <button
              type="button"
              key={edge}
              {...controls(edge)}
              className="kansu-resize"
              aria-label={`${edges[edge]}でサイズ変更`}
              title="ドラッグまたは矢印キーでサイズ変更"
            />
          ))}
        </section>
      </SelectPortalContainerProvider>
    </div>
  );
}
