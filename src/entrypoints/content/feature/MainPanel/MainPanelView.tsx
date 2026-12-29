import { useEffect, useRef } from "react";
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
import { FloatingPanel } from "../../ui/FloatingPanel";
import { PaginationControls } from "../../ui/PaginationControls";
import { RecordTable } from "../../ui/RecordTable";
import { SearchBar } from "../../ui/SearchBar";

interface MainPanelViewProps {
  onRequestClose: () => void;
  configs: ServiceConfig[];
  query: SearchQuery;
  result: SearchResult;
  loading: boolean;
  availableFieldNames: string[];
  onConfigChange: (serviceId: string) => void;
  onKeywordChange: (keyword: string) => void;
  onToggleTargetField: (fieldName: string) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSortBy: (fieldName: string) => void;
  onPageChange: (page: number) => void;
}

export function MainPanelView({
  onRequestClose,
  configs,
  query,
  result,
  loading,
  availableFieldNames,
  onConfigChange,
  onKeywordChange,
  onToggleTargetField,
  onPageSizeChange,
  onSortBy,
  onPageChange,
}: MainPanelViewProps) {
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
  const pagination = {
    page: query.page,
    pageSize: query.pageSize,
    total: result.total,
    onPageChange,
  };
  return (
    <FloatingPanel onClose={onRequestClose}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Alt + ← / → でページ移動できます。検索条件は入力中に自動反映されます。
        </p>
        {configs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            利用可能なサービス設定がありません。Options から設定を追加してください。
          </p>
        ) : (
          <>
            <div className="grid gap-2">
              <Label className="select-text" htmlFor="kansu-service-select">
                サービス
              </Label>
              <Select
                value={query.serviceId}
                items={configs.map((config) => ({ value: config.id, label: config.name }))}
                onValueChange={onConfigChange}
              >
                <SelectTrigger id="kansu-service-select" className="w-full">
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
            </div>

            <SearchBar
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
    </FloatingPanel>
  );
}
