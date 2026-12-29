import { api } from "../api";
import { parseDatabasePaise, toApiDecimal } from "../money";
import type { RecoveryRecord, RecoverySummary } from "../types";

type Row = Record<string, unknown>;

export async function fetchRecoveries(): Promise<RecoverySummary[]> {
  const rows = await api<Row[]>("recoverySummary");
  return rows.map((row) => ({
    partyId: String(row.party_id),
    partyName: String(row.party_name ?? "-"),
    partyDeleted: Boolean(row.party_deleted),
    totalBrokeryPaise: parseDatabasePaise(row.total_brokery),
    totalPaidPaise: parseDatabasePaise(row.total_paid),
    totalDiscountPaise: parseDatabasePaise(row.total_discount),
    balancePaise: parseDatabasePaise(row.balance),
  }));
}

export async function fetchRecoveryHistory(partyId: string): Promise<RecoveryRecord[]> {
  const rows = await api<Row[]>("recoveryHistory", { partyId });
  return rows.map((row) => ({
    id: String(row.id),
    partyId: String(row.party_id),
    amountPaise: parseDatabasePaise(row.amount),
    discountPaise: parseDatabasePaise(row.discount_amount),
    discountPercent: row.discount_percent == null ? null : String(row.discount_percent),
    paidAt: String(row.paid_at),
  }));
}

export async function addRecovery(
  partyId: string,
  amountPaise: bigint,
  paidAt: string,
  discountPaise: bigint,
  discountPercent: string | null,
): Promise<void> {
  await api("addRecovery", {
    partyId,
    amount: toApiDecimal(amountPaise),
    paidAt,
    discountAmount: discountPercent === null ? toApiDecimal(discountPaise) : "0.00",
    discountPercent,
  });
}
