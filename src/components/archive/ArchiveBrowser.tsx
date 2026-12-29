import { useEffect, useMemo, useRef } from "react";
import { notifyError, notifyInfo } from "@/components/ui/Toaster";
import { useSearchStore, useServiceConfigStore } from "@/lib/stores";
import type { SearchQuery, ServiceConfig } from "@/lib/types";
import { ArchiveView } from "./ArchiveView";

const CONFIGS_UPDATED_EVENT_NAME = "kansu:configs-updated";

interface Props {
  prefer?: (config: ServiceConfig) => boolean;
  compact?: boolean;
}

const buildDefaultQueryFromConfig = (config: ServiceConfig): Partial<SearchQuery> => {
  const fieldNames = config.fieldRules
    .map((fieldRule) => fieldRule.name)
    .filter((name) => name.length > 0);
  return {
    serviceId: config.id,
    keyword: "",
    targetFieldNames: fieldNames,
    sortBy: fieldNames[0] ?? "",
    sortOrder: "asc",
    page: 1,
    pageSize: 10,
  };
};

export function ArchiveBrowser({ prefer, compact }: Props) {
  const {
    configs,
    fetchConfigs,
    error: configError,
    loading: refreshing,
  } = useServiceConfigStore();
  const {
    query,
    result,
    loading,
    error,
    reset,
    search,
    setKeyword,
    setTargetFieldNames,
    setSortBy,
    setSortOrder,
    setPage,
    setPageSize,
  } = useSearchStore();

  const activeConfig = useMemo(
    () => configs.find((config) => config.id === query.serviceId) ?? null,
    [configs, query.serviceId],
  );
  const availableFieldNames = useMemo(
    () =>
      activeConfig?.fieldRules
        .map((fieldRule) => fieldRule.name)
        .filter((name) => name.length > 0) ?? [],
    [activeConfig],
  );

  useEffect(() => {
    void fetchConfigs();
  }, [fetchConfigs]);

  useEffect(() => {
    const handleConfigsUpdated = () => {
      void fetchConfigs();
      notifyInfo("設定変更を再取得しました");
    };
    window.addEventListener(CONFIGS_UPDATED_EVENT_NAME, handleConfigsUpdated);
    return () => window.removeEventListener(CONFIGS_UPDATED_EVENT_NAME, handleConfigsUpdated);
  }, [fetchConfigs]);

  useEffect(() => {
    if (error) {
      notifyError(`検索に失敗しました: ${error}`);
    }
  }, [error]);

  useEffect(() => {
    // 初期選択は一度だけ行う。利用者が選んだサービス（監視停止中も含む）を優先する。
    if (activeConfig) return;
    const initial = (prefer && configs.find(prefer)) ?? configs[0];
    if (initial) reset(buildDefaultQueryFromConfig(initial));
    else if (query.serviceId) reset();
  }, [activeConfig, configs, prefer, query.serviceId, reset]);

  const lastKeyword = useRef(query.keyword);
  useEffect(() => {
    if (!activeConfig) return;
    // 再取得後に消えたフィールドを検索やソートに使わない。
    const remaining = query.targetFieldNames.filter((name) => availableFieldNames.includes(name));
    const validSort = availableFieldNames.includes(query.sortBy);
    if (
      availableFieldNames.length > 0 &&
      (!validSort || remaining.length !== query.targetFieldNames.length)
    ) {
      reset({
        ...query,
        sortBy: validSort ? query.sortBy : availableFieldNames[0],
        targetFieldNames:
          remaining.length || !query.targetFieldNames.length ? remaining : availableFieldNames,
        page: 1,
      });
      return;
    }
    const typing = lastKeyword.current !== query.keyword;
    lastKeyword.current = query.keyword;
    if (
      !typing ||
      query.serviceId.trim().length === 0 ||
      query.sortBy.trim().length === 0 ||
      query.targetFieldNames.length === 0
    ) {
      void search();
      return;
    }
    const timerId = window.setTimeout(() => {
      void search();
    }, 300);
    return () => window.clearTimeout(timerId);
  }, [activeConfig, availableFieldNames, query, reset, search]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (!event.altKey) {
        return;
      }
      const totalPages = Math.max(1, Math.ceil(result.total / query.pageSize));
      if (event.key === "ArrowLeft" && query.page > 1) {
        event.preventDefault();
        setPage(query.page - 1);
      }
      if (event.key === "ArrowRight" && query.page < totalPages) {
        event.preventDefault();
        setPage(query.page + 1);
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [query.page, query.pageSize, result.total, setPage]);

  const handleConfigChange = (serviceId: string) => {
    const nextConfig = configs.find((config) => config.id === serviceId);
    if (!nextConfig) {
      return;
    }
    reset(buildDefaultQueryFromConfig(nextConfig));
  };

  const handleToggleTargetField = (fieldName: string) => {
    const selected = query.targetFieldNames.includes(fieldName);
    if (selected) {
      const next = query.targetFieldNames.filter((name) => name !== fieldName);
      setTargetFieldNames(next);
      return;
    }
    setTargetFieldNames([...query.targetFieldNames, fieldName]);
  };

  const handleSortBy = (fieldName: string) => {
    if (query.sortBy === fieldName) {
      setSortOrder(query.sortOrder === "asc" ? "desc" : "asc");
      return;
    }
    setSortBy(fieldName);
    setSortOrder("asc");
  };

  return (
    <ArchiveView
      compact={compact}
      error={configError ?? error}
      configs={configs}
      query={query}
      result={result}
      loading={loading || refreshing}
      onRefresh={() => void fetchConfigs()}
      availableFieldNames={availableFieldNames}
      onConfigChange={handleConfigChange}
      onKeywordChange={setKeyword}
      onToggleTargetField={handleToggleTargetField}
      onPageSizeChange={setPageSize}
      onSortBy={handleSortBy}
      onPageChange={setPage}
    />
  );
}
