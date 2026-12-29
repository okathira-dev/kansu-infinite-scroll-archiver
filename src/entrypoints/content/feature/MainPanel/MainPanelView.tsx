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
              <Label htmlFor="kansu-service-select">サービス</Label>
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

            <RecordTable
              records={result.records}
              fieldNames={availableFieldNames}
              sortBy={query.sortBy}
              sortOrder={query.sortOrder}
              onSortBy={onSortBy}
            />

            <PaginationControls
              page={query.page}
              pageSize={query.pageSize}
              total={result.total}
              onPageChange={onPageChange}
            />

            {loading && <p className="text-xs text-muted-foreground">検索中...</p>}
          </>
        )}
      </div>
    </FloatingPanel>
  );
}
