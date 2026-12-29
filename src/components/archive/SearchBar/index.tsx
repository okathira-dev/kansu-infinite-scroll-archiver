import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SearchBarProps {
  compact?: boolean;
  keyword: string;
  targetFieldNames: string[];
  pageSize: number;
  availableFieldNames: string[];
  onKeywordChange: (keyword: string) => void;
  onToggleTargetField: (fieldName: string) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export function SearchBar({
  compact,
  keyword,
  targetFieldNames,
  pageSize,
  availableFieldNames,
  onKeywordChange,
  onToggleTargetField,
  onPageSizeChange,
}: SearchBarProps) {
  return (
    <section className="space-y-3">
      <div className="grid gap-2">
        <Label className="select-text" htmlFor="kansu-search-input">
          キーワード検索
        </Label>
        <Input
          id="kansu-search-input"
          value={keyword}
          onChange={(event) => onKeywordChange(event.target.value)}
          placeholder="キーワードを入力"
          autoFocus
        />
      </div>

      <details className="rounded-lg border px-3 py-2 text-sm" open={!compact}>
        <summary className="cursor-pointer select-text font-medium">
          検索条件（{targetFieldNames.length} / {availableFieldNames.length} 項目・{pageSize}{" "}
          件ずつ）
        </summary>
        <fieldset className="mt-3 grid gap-2">
          <legend className="mb-2 select-text">検索対象フィールド</legend>
          <div className="flex flex-wrap gap-2">
            {availableFieldNames.map((fieldName) => {
              const selected = targetFieldNames.includes(fieldName);
              return (
                <Button
                  key={fieldName}
                  type="button"
                  size="sm"
                  variant={selected ? "default" : "outline"}
                  onClick={() => onToggleTargetField(fieldName)}
                  aria-pressed={selected}
                >
                  <span aria-hidden="true">{selected ? "✓" : "−"}</span>
                  <span className="select-text">{fieldName}</span>
                </Button>
              );
            })}
          </div>
          {targetFieldNames.length === 0 && <p role="status">検索対象を1つ以上選んでください。</p>}
        </fieldset>

        <div className="mt-3 flex items-center gap-2">
          <Label className="shrink-0 select-text whitespace-nowrap" htmlFor="kansu-page-size">
            表示件数
          </Label>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              if (!value) {
                return;
              }
              onPageSizeChange(Number(value));
            }}
          >
            <SelectTrigger id="kansu-page-size" className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </details>
    </section>
  );
}
