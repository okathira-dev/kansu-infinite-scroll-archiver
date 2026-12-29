import { ArrowDownAZIcon, ArrowUpAZIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ExtractedRecord, FieldRule, SortOrder } from "@/lib/types";

import { FieldValue } from "./FieldValue";

interface RecordTableProps {
  fieldRules?: FieldRule[];
  records: ExtractedRecord[];
  fieldNames: string[];
  sortBy: string;
  sortOrder: SortOrder;
  onSortBy: (fieldName: string) => void;
}

export function RecordTable({
  records,
  fieldRules = [],
  fieldNames,
  sortBy,
  sortOrder,
  onSortBy,
}: RecordTableProps) {
  const [order, setOrder] = useState<string[]>([]);
  const columns = [
    ...order.filter((name) => fieldNames.includes(name)),
    ...fieldNames.filter((name) => !order.includes(name)),
  ];
  function move(index: number, offset: number) {
    const next = [...columns];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(index + offset, 0, moved);
    setOrder(next);
  }
  const types = new Map(fieldRules.map((rule) => [rule.name, rule.type]));
  const images = new Map<string, HTMLImageElement>();
  if (fieldRules.some((rule) => rule.type === "imageUrl")) {
    for (const image of document.images) {
      if (image.complete && image.naturalWidth > 0) images.set(image.currentSrc, image);
    }
  }
  if (fieldNames.length === 0) {
    return <p className="text-sm text-muted-foreground">表示対象フィールドがありません。</p>;
  }

  return (
    <div className="rounded-md border">
      {columns.length > 1 && (
        <details className="border-b px-3 py-2 text-sm">
          <summary className="cursor-pointer select-text">列の並べ替え</summary>
          <ol className="mt-2 space-y-1">
            {columns.map((name, index) => (
              <li key={name} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 break-all select-text">
                  {index + 1}. {name}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={index === 0}
                  aria-label={`${name} を左へ`}
                  onClick={() => move(index, -1)}
                >
                  ←
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={index === columns.length - 1}
                  aria-label={`${name} を右へ`}
                  onClick={() => move(index, 1)}
                >
                  →
                </Button>
              </li>
            ))}
          </ol>
        </details>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((fieldName) => (
              <TableHead
                key={fieldName}
                aria-sort={
                  sortBy === fieldName
                    ? sortOrder === "asc"
                      ? "ascending"
                      : "descending"
                    : undefined
                }
              >
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-auto p-0 font-semibold select-text"
                  onClick={() => onSortBy(fieldName)}
                >
                  {fieldName}
                  {sortBy === fieldName &&
                    (sortOrder === "asc" ? (
                      <ArrowUpAZIcon className="ml-1 size-4" />
                    ) : (
                      <ArrowDownAZIcon className="ml-1 size-4" />
                    ))}
                </Button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {records.length === 0 ? (
            <TableRow>
              <TableCell colSpan={fieldNames.length} className="text-center text-muted-foreground">
                検索結果がありません
              </TableCell>
            </TableRow>
          ) : (
            records.map((record) => (
              <TableRow key={`${record.serviceId}:${record.uniqueKey}`}>
                {columns.map((fieldName) => (
                  <TableCell
                    key={fieldName}
                    className="min-w-28 max-w-80 whitespace-normal break-words select-text"
                  >
                    <FieldValue
                      images={images}
                      type={types.get(fieldName)}
                      raw={record.fieldValues[fieldName]?.raw ?? ""}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
