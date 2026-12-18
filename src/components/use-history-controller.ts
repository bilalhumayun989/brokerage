"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppConstants } from "@/lib/constants";
import {
  emptyHistoryFilter,
  resolveUtcRange,
  type DatePreset,
  type HistoryFilter,
} from "@/lib/history-filter";
import {
  fetchHistoryData,
  fetchHistoryPage,
  softDeleteEntry,
  updateEntry,
  type Cursor,
} from "@/lib/repositories/entries-repository";
import {
  emptyHistorySummary,
  type BrokeryEntry,
  type HistorySummary,
} from "@/lib/types";
import { userMessage } from "./app-state";

export interface HistoryController {
  filter: HistoryFilter;
  summary: HistorySummary;
  items: BrokeryEntry[];
  isLoadingInitial: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  hasLoaded: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  setPreset: (preset: DatePreset) => void;
  setCustomRange: (startKey: string, endKey: string) => void;
  setPartyId: (partyId: string | null) => void;
  showParty: (partyId: string, preset: DatePreset, startKey?: string, endKey?: string) => void;
  setSearch: (search: string) => void;
  deleteEntry: (id: string) => Promise<void>;
  updateEntry: (
    id: string,
    partyId: string,
    bags: number,
    ratePaise: bigint,
  ) => Promise<void>;
}

export function useHistoryController(initial?: Partial<HistoryFilter>): HistoryController {
  const [filter, setFilter] = useState<HistoryFilter>({
    ...emptyHistoryFilter,
    ...initial,
  });
  const [summary, setSummary] = useState<HistorySummary>(emptyHistorySummary);
  const [items, setItems] = useState<BrokeryEntry[]>([]);
  const [isLoadingInitial, setIsLoadingInitial] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestId = useRef(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const filterRef = useRef(filter);
  filterRef.current = filter;

  useEffect(() => {
    void refresh();
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
    // Load once on mount; filter changes call refresh explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(async () => {
    const reqId = ++requestId.current;
    setIsLoadingInitial(true);
    setError(null);
    try {
      const current = filterRef.current;
      const { summary: summaryRow, items: page } = await fetchHistoryData(
        current,
        null,
        AppConstants.historyPageSize,
      );
      if (reqId !== requestId.current) return;
      setSummary(summaryRow);
      setItems(page);
      setHasMore(page.length >= AppConstants.historyPageSize);
      setHasLoaded(true);
    } catch (e) {
      if (reqId !== requestId.current) return;
      setError(userMessage(e));
    } finally {
      if (reqId === requestId.current) setIsLoadingInitial(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    const currentItems = itemsRef.current;
    if (isLoadingInitialRef.current || isLoadingMoreRef.current || !hasMoreRef.current || currentItems.length === 0) {
      return;
    }
    const reqId = requestId.current;
    const last = currentItems[currentItems.length - 1];
    setIsLoadingMore(true);
    try {
      const cursor: Cursor = { createdAtIso: new Date(last.createdAt).toISOString(), id: last.id };
      const page = await fetchHistoryPage(filterRef.current, cursor, AppConstants.historyPageSize);
      if (reqId !== requestId.current) return;
      setItems((prev) => [...prev, ...page]);
      setHasMore(page.length >= AppConstants.historyPageSize);
    } catch (e) {
      if (reqId !== requestId.current) return;
      setError(userMessage(e));
    } finally {
      if (reqId === requestId.current) setIsLoadingMore(false);
    }
  }, []);

  // Ref mirrors so loadMore reads fresh state without re-creating the callback.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const isLoadingInitialRef = useRef(isLoadingInitial);
  isLoadingInitialRef.current = isLoadingInitial;
  const isLoadingMoreRef = useRef(isLoadingMore);
  isLoadingMoreRef.current = isLoadingMore;
  const hasMoreRef = useRef(hasMore);
  hasMoreRef.current = hasMore;

  const setPreset = useCallback(
    (preset: DatePreset) => {
      const current = filterRef.current;
      const next = {
        ...current,
        preset,
        customStartKey: preset === "custom" ? current.customStartKey : undefined,
        customEndKey: preset === "custom" ? current.customEndKey : undefined,
      };
      filterRef.current = next;
      setFilter(next);
      void refresh();
    },
    [refresh],
  );

  const setCustomRange = useCallback(
    (startKey: string, endKey: string) => {
      const next: HistoryFilter = {
        ...filterRef.current,
        preset: "custom",
        customStartKey: startKey,
        customEndKey: endKey,
      };
      filterRef.current = next;
      setFilter(next);
      void refresh();
    },
    [refresh],
  );

  const setPartyId = useCallback(
    (partyId: string | null) => {
      const next = { ...filterRef.current, partyId };
      filterRef.current = next;
      setFilter(next);
      void refresh();
    },
    [refresh],
  );

  const showParty = useCallback(
    (partyId: string, preset: DatePreset, startKey?: string, endKey?: string) => {
      const next: HistoryFilter = {
        preset,
        customStartKey: startKey,
        customEndKey: endKey,
        partyId,
        search: "",
      };
      filterRef.current = next;
      setFilter(next);
      void refresh();
    },
    [refresh],
  );

  const setSearch = useCallback(
    (search: string) => {
      const next = { ...filterRef.current, search };
      filterRef.current = next;
      setFilter(next);
      if (debounce.current) clearTimeout(debounce.current);
      debounce.current = setTimeout(() => {
        void refresh();
      }, 300);
    },
    [refresh],
  );

  const deleteEntry = useCallback(
    async (id: string) => {
      await softDeleteEntry(id);
      await refresh();
    },
    [refresh],
  );

  const updateEntryValues = useCallback(
    async (id: string, partyId: string, bags: number, ratePaise: bigint) => {
      await updateEntry(id, partyId, bags, ratePaise);
      await refresh();
    },
    [refresh],
  );

  return {
    filter,
    summary,
    items,
    isLoadingInitial,
    isLoadingMore,
    hasMore,
    hasLoaded,
    error,
    refresh,
    loadMore,
    setPreset,
    setCustomRange,
    setPartyId,
    showParty,
    setSearch,
    deleteEntry: deleteEntry,
    updateEntry: updateEntryValues,
  };
}

export { resolveUtcRange };
