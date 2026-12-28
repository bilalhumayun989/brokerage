"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useLanguage } from "@/components/language";
import { addRecovery, fetchRecoveries, fetchRecoveryHistory } from "@/lib/repositories/recovery-repository";
import { formatRupees, tryParsePaise } from "@/lib/money";
import { formatShortDate, toDateKey } from "@/lib/date";
import { filterDecimalInput } from "@/lib/validators";
import type { RecoveryRecord, RecoverySummary } from "@/lib/types";
import { userMessage, useAppState, useToast } from "@/components/app-state";
import { useAccountEmail, useAccountName, useSignOut } from "@/components/shell";
import { PartySelect } from "@/components/party-select";
import { Card, FilledButton, PageHeader, Spinner, TextInput } from "@/components/ui";

export default function RecoveryPage() {
  const state = useAppState();
  const { showToast } = useToast();
  const signOut = useSignOut();
  const email = useAccountEmail();
  const accountName = useAccountName();
  const { t } = useLanguage();
  const [rows, setRows] = useState<RecoverySummary[]>([]);
  const [history, setHistory] = useState<RecoveryRecord[]>([]);
  const [partyId, setPartyId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [paidDate, setPaidDate] = useState(toDateKey(new Date()));
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [partySearch, setPartySearch] = useState("");
  const [showAllParties, setShowAllParties] = useState(false);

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
  const displayedOutstanding = selected?.balancePaise ?? outstanding;
  const filteredRows = useMemo(() => {
    const query = partySearch.trim().toLocaleLowerCase();
    return rows.filter((row) => row.partyName.toLocaleLowerCase().includes(query));
  }, [partySearch, rows]);
  const visibleRows = showAllParties || partySearch.trim() ? filteredRows : filteredRows.slice(0, 10);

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
      <PageHeader title="Recovery" onSignOut={signOut} email={email} name={accountName} />
      <Card className="mt-5 p-4">
        <div className="mb-4 rounded-xl bg-primary-soft p-3">
          <p className="text-sm text-black/60">{selected ? `${t("Outstanding for")} ${selected.partyName}` : t("Total outstanding · all parties")}</p>
          <p className="mt-1 text-2xl font-bold text-primary">{formatRupees(displayedOutstanding)}</p>
        </div>
        <div className="flex flex-col gap-3.5">
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">{t("Party")}</span>
            <PartySelect parties={partyChoices} selectedPartyId={partyId} onChange={setPartyId} emptyHint="Add a party from Entry first" />
          </div>
          {selected && (
            <div className="rounded-xl border border-black/8 p-3 text-sm">
              <div className="flex justify-between gap-2"><span className="text-black/60">{t("Total brokerage")}</span><strong>{formatRupees(selected.totalBrokeryPaise)}</strong></div>
              <div className="mt-1 flex justify-between gap-2"><span className="text-black/60">{t("Recovered so far")}</span><strong>{formatRupees(selected.totalPaidPaise)}</strong></div>
              <div className="mt-2 flex justify-between gap-2 border-t border-black/8 pt-2"><span className="font-semibold">{t("Remaining balance")}</span><strong className="text-primary">{formatRupees(selected.balancePaise)}</strong></div>
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">{t("Amount recovered")}</span>
            <TextInput inputMode="decimal" value={amount} disabled={!selected || saving || selected.balancePaise <= 0n} onChange={(event) => setAmount(filterDecimalInput(event.target.value, { decimalRange: 2, maxIntegerDigits: 12 }))} placeholder="0.00" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">{t("Recovery date")}</span>
            <TextInput type="date" value={paidDate} disabled={saving} onChange={(event) => setPaidDate(event.target.value)} />
          </label>
          <FilledButton disabled={!selected || saving || selected.balancePaise <= 0n} onClick={() => void save()}>
            {saving ? t("Saving…") : selected?.balancePaise === 0n ? t("Fully paid") : t("Record recovery")}
          </FilledButton>
        </div>
      </Card>

      {partyId && (
        <section className="mt-5 rounded-2xl border border-black/8 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
          <div><h2 className="text-base font-bold">{selected?.partyName ?? t("Party")} {t("recoveries")}</h2><p className="mt-0.5 text-xs text-black/50">{t("Money recovered from this party")}</p></div>
            <span className="shrink-0 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{history.length} records</span>
          </div>
          {loadingHistory ? <div className="grid place-items-center py-6"><Spinner size={22} /></div> : history.length === 0 ? (
            <p className="py-4 text-center text-sm text-black/55">{t("No recoveries recorded for this party yet.")}</p>
          ) : (
            <div className="flex max-h-[360px] flex-col gap-2 overflow-y-auto pr-1">
              {history.map((record) => <Card key={record.id} className="flex items-center justify-between gap-3 p-3"><span className="text-sm text-black/60">{formatShortDate(new Date(record.paidAt))}</span><strong className="text-primary">{formatRupees(record.amountPaise)}</strong></Card>)}
            </div>
          )}
        </section>
      )}

      <div className="mb-3 mt-6 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold">{t("All party balances")}</h2>
        <span className="text-xs text-black/50">{rows.length} parties</span>
      </div>
      <div className="relative mb-3">
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
        <TextInput value={partySearch} onChange={(event) => { setPartySearch(event.target.value); setShowAllParties(false); }} placeholder={t("Search parties")} className="pl-10 pr-10" />
        {partySearch && <button type="button" aria-label={t("Clear party search")} onClick={() => setPartySearch("")} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-black/50 hover:bg-black/5"><X size={16} /></button>}
      </div>
      {loading ? <div className="grid place-items-center py-8"><Spinner /></div> : error ? (
        <Card className="p-4"><p className="text-sm text-danger">{error}</p><button className="mt-2 text-sm font-medium text-primary" onClick={() => void loadSummary()}>{t("Retry")}</button></Card>
      ) : rows.length === 0 ? <p className="py-5 text-center text-sm text-black/55">{t("No parties yet")}</p> : filteredRows.length === 0 ? <p className="py-5 text-center text-sm text-black/55">{t("No parties match")} “{partySearch}”.</p> : (
        <div className="flex flex-col gap-2">
          {visibleRows.map((row) => (
            <button key={row.partyId} type="button" onClick={() => setPartyId(row.partyId)} className={`rounded-[14px] border bg-white p-3 text-left ${partyId === row.partyId ? "border-primary" : "border-black/8"}`}>
              <span className="flex justify-between gap-3"><span className="truncate font-semibold">{row.partyName}{row.partyDeleted ? " (Archived)" : ""}</span><span className={`shrink-0 font-bold ${row.balancePaise === 0n ? "text-primary" : "text-black/85"}`}>{row.balancePaise === 0n ? "Paid" : formatRupees(row.balancePaise)}</span></span>
              <span className="mt-1 block text-xs text-black/55">{t("Recovered")} {formatRupees(row.totalPaidPaise)} {t("of")} {formatRupees(row.totalBrokeryPaise)}</span>
            </button>
          ))}
        </div>
      )}
      {!partySearch.trim() && filteredRows.length > 10 && <button type="button" onClick={() => setShowAllParties((shown) => !shown)} className="mt-3 h-10 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary-soft">{showAllParties ? t("Show fewer parties") : `${t("View all")} ${filteredRows.length} ${t("Parties")}`}</button>}
    </div>
  );
}
