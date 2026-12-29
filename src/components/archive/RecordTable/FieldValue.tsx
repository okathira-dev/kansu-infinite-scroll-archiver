import { useEffect, useRef } from "react";
import type { FieldType } from "@/lib/types";

function webUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (url.username || url.password) return null;
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** 既に読み込み済みの画像を描画する。保存済みの URL にアクセスしない。 */
function Preview({ image }: { image: HTMLImageElement }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current || !image.naturalWidth) return;
    const scale = Math.min(1, 160 / image.naturalWidth, 100 / image.naturalHeight);
    canvas.current.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.current.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.current
      .getContext("2d")
      ?.drawImage(image, 0, 0, canvas.current.width, canvas.current.height);
  }, [image]);
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={image.alt || "保存した画像のプレビュー"}
      className="mb-1 rounded"
    />
  );
}

export function FieldValue({
  raw,
  type,
  images,
}: {
  raw: string;
  type?: FieldType;
  images?: Map<string, HTMLImageElement>;
}) {
  if (type !== "linkUrl" && type !== "imageUrl") return raw;
  const url = webUrl(raw);
  if (!url) return raw;
  const image = type === "imageUrl" ? images?.get(url) : undefined;
  return (
    <>
      {image && <Preview image={image} />}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all underline underline-offset-2"
      >
        {raw}
      </a>
    </>
  );
}
