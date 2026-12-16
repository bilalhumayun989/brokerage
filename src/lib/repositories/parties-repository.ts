"use client";

import { parseDatabasePaise, toApiDecimal } from "../money";
import type { Party } from "../types";

import { api } from "../api";

type Row = Record<string, unknown>;

function parseParty(row: Row): Party {
  return {
    id: String(row.id),
    name: String(row.name ?? "").trim(),
    commissionPerBagPaise: parseDatabasePaise(row.commission_per_bag),
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? row.created_at ?? ""),
    qualityNote: (row.quality_note as string | null) ?? null,
  };
}

export async function fetchPartyLists(): Promise<{ active: Party[]; archived: Party[] }> {
  const rows = await api<Row[]>("allParties");
  return {
    active: rows.filter((row) => row.deleted_at === null || row.deleted_at === undefined).map(parseParty),
    archived: rows.filter((row) => row.deleted_at !== null && row.deleted_at !== undefined).map(parseParty),
  };
}

export async function addParty(
  name: string,
  commissionPerBagPaise: bigint,
): Promise<Party> {
  return parseParty(
    await api<Row>("add", {
      name,
      commission: toApiDecimal(commissionPerBagPaise),
    }),
  );
}

export async function updateParty(
  id: string,
  name: string,
  commissionPerBagPaise: bigint,
): Promise<Party> {
  return parseParty(
    await api<Row>("edit", {
      id,
      name,
      commission: toApiDecimal(commissionPerBagPaise),
    }),
  );
}

export async function updateQualityNote(
  id: string,
  note: string,
): Promise<Party> {
  return parseParty(await api<Row>("partyNote", { id, note }));
}

export async function softDeleteParty(id: string): Promise<void> {
  await api("archive", { id });
}

export async function restoreParty(id: string): Promise<void> {
  await api("restore", { id });
}

export async function permanentlyDeleteParty(id: string): Promise<void> {
  await api("purge", { id });
}
