import { Button } from "@/components/ui/button";

interface PaginationControlsProps {
  above?: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function PaginationControls({
  above = false,
  page,
  pageSize,
  total,
  onPageChange,
}: PaginationControlsProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <nav
      aria-label={above ? "表の上のページ移動" : "表の下のページ移動"}
      className="flex flex-wrap items-center justify-between gap-2"
    >
      {above ? (
        <span className="text-xs text-muted-foreground">
          {total} 件中 {(page - 1) * pageSize + 1}〜{Math.min(page * pageSize, total)} 件
        </span>
      ) : (
        <p className="text-xs text-muted-foreground">
          合計 {total} 件 / {page} / {totalPages} ページ
        </p>
      )}
      <div className="flex gap-2">
        <Button
          id={above ? undefined : "kansu-prev-page"}
          type="button"
          size="sm"
          variant="outline"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          前へ
        </Button>
        <Button
          id={above ? undefined : "kansu-next-page"}
          type="button"
          size="sm"
          variant="outline"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          次へ
        </Button>
      </div>
    </nav>
  );
}
