"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { addRecovery, fetchRecoveries, fetchRecoveryHistory } from "@/lib/repositories/recovery-repository";
import { formatRupees, tryParsePaise } from "@/lib/money";
import { formatShortDate, toDateKey } from "@/lib/date";
import { filterDecimalInput } from "@/lib/validators";
import type { RecoveryRecord, RecoverySummary } from "@/lib/types";
import { userMessage, useAppState, useToast } from "@/components/app-state";
import { useSignOut } from "@/components/shell";
import { PartySelect } from "@/components/party-select";
import { Card, FilledButton, PageHeader, Spinner, TextInput } from "@/components/ui";

export default function RecoveryPage() {
  const state = useAppState();
  const { showToast } = useToast();
  const signOut = useSignOut();
  const [rows, setRows] = useState<RecoverySummary[]>([]);
  const [history, setHistory] = useState<RecoveryRecord[]>([]);
  const [partyId, setPartyId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [paidDate, setPaidDate] = useState(toDateKey(new Date()));
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setError(null);
    try {
      setRows(await fetchRecoveries());
    } catch (reason) {
      setError(userMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadSummary(); }, [loadSummary]);
  useEffect(() => {
    if (!partyId) { setHistory([]); return; }
    let cancelled = false;
    setLoadingHistory(true);
    void fetchRecoveryHistory(partyId)
      .then((records) => { if (!cancelled) setHistory(records); })
      .catch((reason) => { if (!cancelled) showToast(userMessage(reason)); })
      .finally(() => { if (!cancelled) setLoadingHistory(false); });
    return () => { cancelled = true; };
  }, [partyId, showToast]);

  const selected = rows.find((row) => row.partyId === partyId) ?? null;
  const partyChoices = [...state.parties, ...state.archivedParties];
  const amountPaise = tryParsePaise(amount) ?? 0n;
  const outstanding = useMemo(() => rows.reduce((total, row) => total + row.balancePaise, 0n), [rows]);

  async function save() {
    if (!partyId || !selected || saving) return;
    if (amountPaise <= 0n) return showToast("Enter a recovery amount greater than zero.");
    if (amountPaise > selected.balancePaise) return showToast("Recovery cannot be more than the remaining balance.");
    if (!paidDate) return showToast("Choose the recovery date.");
    setSaving(true);
    try {
      await addRecovery(partyId, amountPaise, new Date(`${paidDate}T12:00:00`).toISOString());
      setAmount("");
      await loadSummary();
      setHistory(await fetchRecoveryHistory(partyId));
      showToast("Recovery recorded");
    } catch (reason) {
      showToast(userMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader title="Recovery" onSignOut={signOut} />
      <Card className="mt-5 p-4">
        <div className="mb-4 rounded-xl bg-primary-soft p-3">
          <p className="text-sm text-black/60">Total outstanding</p>
          <p className="mt-1 text-2xl font-bold text-primary">{formatRupees(outstanding)}</p>
        </div>
        <div className="flex flex-col gap-3.5">
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">Party</span>
            <PartySelect parties={partyChoices} selectedPartyId={partyId} onChange={setPartyId} emptyHint="Add a party from Entry first" />
          </div>
          {selected && (
            <div className="rounded-xl border border-black/8 p-3 text-sm">
              <div className="flex justify-between gap-2"><span className="text-black/60">Total sales</span><strong>{formatRupees(selected.totalAmountPaise)}</strong></div>
              <div className="mt-1 flex justify-between gap-2"><span className="text-black/60">Paid so far</span><strong>{formatRupees(selected.totalPaidPaise)}</strong></div>
              <div className="mt-2 flex justify-between gap-2 border-t border-black/8 pt-2"><span className="font-semibold">Remaining balance</span><strong className="text-primary">{formatRupees(selected.balancePaise)}</strong></div>
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">Recovery amount</span>
            <TextInput inputMode="decimal" value={amount} disabled={!selected || saving || selected.balancePaise <= 0n} onChange={(event) => setAmount(filterDecimalInput(event.target.value, { decimalRange: 2, maxIntegerDigits: 12 }))} placeholder="0.00" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">Date paid</span>
            <TextInput type="date" value={paidDate} disabled={saving} onChange={(event) => setPaidDate(event.target.value)} />
          </label>
          <FilledButton disabled={!selected || saving || selected.balancePaise <= 0n} onClick={() => void save()}>
            {saving ? "Saving…" : selected?.balancePaise === 0n ? "Fully paid" : "Record recovery"}
          </FilledButton>
        </div>
      </Card>

      <h2 className="mb-2 mt-6 text-base font-bold">Party balances</h2>
      {loading ? <div className="grid place-items-center py-8"><Spinner /></div> : error ? (
        <Card className="p-4"><p className="text-sm text-danger">{error}</p><button className="mt-2 text-sm font-medium text-primary" onClick={() => void loadSummary()}>Retry</button></Card>
      ) : rows.length === 0 ? <p className="py-5 text-center text-sm text-black/55">No parties yet</p> : (
        <div className="flex flex-col gap-2">
          {rows.map((row) => (
            <button key={row.partyId} type="button" onClick={() => setPartyId(row.partyId)} className={`rounded-[14px] border bg-white p-3 text-left ${partyId === row.partyId ? "border-primary" : "border-black/8"}`}>
              <span className="flex justify-between gap-3"><span className="truncate font-semibold">{row.partyName}{row.partyDeleted ? " (Archived)" : ""}</span><span className={`shrink-0 font-bold ${row.balancePaise === 0n ? "text-primary" : "text-black/85"}`}>{row.balancePaise === 0n ? "Paid" : formatRupees(row.balancePaise)}</span></span>
              <span className="mt-1 block text-xs text-black/55">Paid {formatRupees(row.totalPaidPaise)} of {formatRupees(row.totalAmountPaise)}</span>
            </button>
          ))}
        </div>
      )}

      {partyId && (
        <section className="mt-6">
          <h2 className="mb-2 text-base font-bold">Recovery history</h2>
          {loadingHistory ? <div className="grid place-items-center py-6"><Spinner size={22} /></div> : history.length === 0 ? (
            <p className="py-4 text-center text-sm text-black/55">No recoveries recorded for this party</p>
          ) : (
            <div className="flex flex-col gap-2">
              {history.map((record) => <Card key={record.id} className="flex items-center justify-between gap-3 p-3"><span className="text-sm text-black/60">{formatShortDate(new Date(record.paidAt))}</span><strong className="text-primary">{formatRupees(record.amountPaise)}</strong></Card>)}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
