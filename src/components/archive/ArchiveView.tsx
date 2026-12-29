import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import type { SearchQuery, SearchResult, ServiceConfig } from "@/lib/types";
import { PaginationControls } from "./PaginationControls";
import { RecordTable } from "./RecordTable";
import { SearchBar } from "./SearchBar";

interface ArchiveViewProps {
  compact?: boolean;
  error?: string | null;
  configs: ServiceConfig[];
  query: SearchQuery;
  result: SearchResult;
  loading: boolean;
  availableFieldNames: string[];
  onRefresh: () => void;
  onConfigChange: (serviceId: string) => void;
  onKeywordChange: (keyword: string) => void;
  onToggleTargetField: (fieldName: string) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSortBy: (fieldName: string) => void;
  onPageChange: (page: number) => void;
}

export function ArchiveView({
  compact,
  error,
  configs,
  query,
  result,
  loading,
  availableFieldNames,
  onRefresh,
  onConfigChange,
  onKeywordChange,
  onToggleTargetField,
  onPageSizeChange,
  onSortBy,
  onPageChange,
}: ArchiveViewProps) {
  const start = useRef<HTMLDivElement>(null);
  const previousPage = useRef(query.page);
  useEffect(() => {
    const marker = start.current;
    const scroll = marker?.closest<HTMLElement>("[data-archive-scroll]");
    if (previousPage.current !== query.page && marker && scroll) {
      scroll.scrollTop +=
        marker.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12;
    }
    previousPage.current = query.page;
  }, [query.page]);
  const config = configs.find((entry) => entry.id === query.serviceId);
  const refresh = (
    <Button
      type="button"
      className="shrink-0"
      variant="outline"
      onClick={onRefresh}
      disabled={loading}
    >
      再読み込み
    </Button>
  );
  const pagination = {
    page: query.page,
    pageSize: query.pageSize,
    total: result.total,
    onPageChange,
  };
  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {!compact && (
        <p className="text-sm text-muted-foreground">
          Alt + ← / → でページ移動できます。検索条件は入力中に自動反映されます。
        </p>
      )}
      {configs.length === 0 ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {loading
              ? "サービス設定を取得中です。"
              : "利用可能なサービス設定がありません。設定画面から追加してください。"}
          </p>
          {refresh}
        </div>
      ) : (
        <>
          <div className="grid gap-2">
            <Label className="select-text" htmlFor="kansu-service-select">
              サービス
            </Label>
            <div className="flex items-center gap-2">
              <Select
                value={query.serviceId}
                items={configs.map((config) => ({ value: config.id, label: config.name }))}
                onValueChange={onConfigChange}
              >
                <SelectTrigger id="kansu-service-select" className="min-w-0 flex-1">
                  <SelectValue placeholder="サービスを選択" />
                </SelectTrigger>
                <SelectContent>
                  {configs.map((config) => (
                    <SelectItem key={config.id} value={config.id}>
                      {config.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {refresh}
            </div>
          </div>

          <SearchBar
            compact={compact}
            keyword={query.keyword}
            targetFieldNames={query.targetFieldNames}
            availableFieldNames={availableFieldNames}
            pageSize={query.pageSize}
            onKeywordChange={onKeywordChange}
            onToggleTargetField={onToggleTargetField}
            onPageSizeChange={onPageSizeChange}
          />

          <Separator />

          <div ref={start} className="scroll-mt-3">
            {result.total > query.pageSize && <PaginationControls above {...pagination} />}
          </div>
          <RecordTable
            key={query.serviceId}
            fieldRules={config?.fieldRules}
            records={result.records}
            fieldNames={availableFieldNames}
            sortBy={query.sortBy}
            sortOrder={query.sortOrder}
            onSortBy={onSortBy}
          />

          <PaginationControls {...pagination} />

          {loading && <p className="text-xs text-muted-foreground">検索中...</p>}
        </>
      )}
    </div>
  );
}
