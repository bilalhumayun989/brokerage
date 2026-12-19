"use client";

import { AppConstants } from "../constants";
import { resolveUtcRange, type HistoryFilter } from "../history-filter";
import { parseDatabasePaise, toApiDecimal } from "../money";
import {
  emptyHistorySummary,
  type BrokeryEntry,
  type HistorySummary,
  type PartySummary,
} from "../types";

import { api } from "../api";

type Row = Record<string, unknown>;

export interface Cursor {
  createdAtIso: string;
  id: string;
}

export function parseEntry(row: Row): BrokeryEntry {
  return {
    id: String(row.id),
    partyId: String(row.party_id),
    partyName: (row.party_name as string) ?? "-",
    partyDeleted: (row.party_deleted as boolean) ?? false,
    bags: Number(row.bags ?? 0),
    ratePaise: parseDatabasePaise(row.rate),
    commissionPerBagPaise: parseDatabasePaise(row.commission_per_bag),
    totalAmountPaise: parseDatabasePaise(row.total_amount),
    totalBrokeryPaise: parseDatabasePaise(row.total_brokery),
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? row.created_at ?? ""),
    qualityNote: (row.quality_note as string | null) ?? null,
    remarks: String(row.remarks ?? ""),
    partyQualityNote: (row.party_quality_note as string | null) ?? null,
    buyer: String(row.buyer ?? ""),
    qualityName: (row.quality_name as string | null) ?? null,
  };
}

function criteria(filter: HistoryFilter) {
  const range = resolveUtcRange(filter);
  return {
    partyId: filter.partyId,
    start: range?.[0],
    end: range?.[1],
    search: filter.search.trim(),
  };
}

export async function saveQualityNote(
  entryId: string,
  note: string,
): Promise<void> {
  await api("entryNote", { id: entryId, note });
}

export async function createEntry(
  id: string,
  partyId: string,
  bags: number,
  ratePaise: bigint,
  details: { commissionPaise: bigint; buyer: string; qualityId: string | null; createdAt: string; remarks: string },
): Promise<void> {
  await api("create", {
    id,
    partyId,
    bags,
    rate: toApiDecimal(ratePaise),
    commission: toApiDecimal(details.commissionPaise),
    buyer: details.buyer,
    qualityId: details.qualityId,
    createdAt: details.createdAt,
    remarks: details.remarks,
  });
}

export async function updateEntry(
  id: string,
  partyId: string,
  bags: number,
  ratePaise: bigint,
): Promise<BrokeryEntry> {
  return parseEntry(
    await api<Row>("update", {
      id,
      partyId,
      bags,
      rate: toApiDecimal(ratePaise),
    }),
  );
}

export async function softDeleteEntry(id: string): Promise<void> {
  await api("remove", { id });
}

export async function fetchHistoryPage(
  filter: HistoryFilter,
  cursor: Cursor | null,
  limit = AppConstants.historyPageSize,
): Promise<BrokeryEntry[]> {
  return (
    await api<Row[]>("history", {
      ...criteria(filter),
      after: cursor?.createdAtIso,
      last: cursor?.id,
      limit,
    })
  ).map(parseEntry);
}

export async function fetchSummary(
  filter: HistoryFilter,
): Promise<HistorySummary> {
  const list = await api<Row[]>("summary", criteria(filter));
  return parseHistorySummary(list[0]);
}

function parseHistorySummary(row?: Row): HistorySummary {
  if (!row) return emptyHistorySummary;
  return {
    totalCount: Number(row.total_count ?? 0),
    totalBags: Number(row.total_bags ?? 0),
    totalAmountPaise: parseDatabasePaise(row.total_amount),
    totalBrokeryPaise: parseDatabasePaise(row.total_brokery),
  };
}

export async function fetchHistoryData(
  filter: HistoryFilter,
  cursor: Cursor | null,
  limit = AppConstants.historyPageSize,
): Promise<{ items: BrokeryEntry[]; summary: HistorySummary }> {
  const result = await api<{ items: Row[]; summary?: Row }>("historyData", {
    ...criteria(filter),
    after: cursor?.createdAtIso,
    last: cursor?.id,
    limit,
  });
  return {
    items: result.items.map(parseEntry),
    summary: parseHistorySummary(result.summary),
  };
}

export async function fetchPartySummary(
  filter: HistoryFilter,
): Promise<PartySummary[]> {
  const list = await api<Row[]>("group", criteria(filter));
  return list.map((row) => ({
    partyId: String(row.party_id),
    partyName: (row.party_name as string) ?? "-",
    partyDeleted: (row.party_deleted as boolean) ?? false,
    entryCount: Number(row.entry_count ?? 0),
    totalBags: Number(row.total_bags ?? 0),
    totalAmountPaise: parseDatabasePaise(row.total_amount),
    totalBrokeryPaise: parseDatabasePaise(row.total_brokery),
  }));
}
