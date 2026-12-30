"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, ChevronRight, Download, MoreVertical, Package, Search, Share2, Users, Wallet, X } from "lucide-react";
import { formatRupees } from "@/lib/money";
import { formatShortDate } from "@/lib/date";
import {
  customRangeLabel,
  DATE_PRESETS,
  type DatePreset,
} from "@/lib/history-filter";
import type { BrokeryEntry } from "@/lib/types";
import { userMessage, useAppState, useToast } from "@/components/app-state";
import { DateRangeModal } from "@/components/date-range-modal";
import { EditEntryModal, EntryDetailsModal } from "@/components/entry-modals";
import { useAccountEmail, useAccountName, useSignOut } from "@/components/shell";
import { useHistoryController } from "@/components/use-history-controller";
import { fetchHistoryPage, type Cursor } from "@/lib/repositories/entries-repository";
import { useLanguage } from "@/components/language";
import { fetchRecoveryHistory } from "@/lib/repositories/recovery-repository";
import { resolveUtcRange } from "@/lib/history-filter";
import type { RecoveryRecord } from "@/lib/types";
import {
  Card,
  ChoiceChip,
  ConfirmDialog,
  IconButton,
  PageHeader,
  Spinner,
  TextInput,
} from "@/components/ui";

function HistoryContent() {
  const searchParams = useSearchParams();
  const state = useAppState();
  const { showToast } = useToast();
  const signOut = useSignOut();
  const email = useAccountEmail();
  const accountName = useAccountName();
  const { t } = useLanguage();

  const initialFilter = useMemo(() => {
    const party = searchParams.get("party");
    const presetParam = searchParams.get("preset");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const validPresets: DatePreset[] = ["all", "today", "thisWeek", "thisMonth", "custom"];
    const preset = validPresets.includes(presetParam as DatePreset)
      ? (presetParam as DatePreset)
      : "all";
    return {
      preset,
      partyId: party ?? null,
      customStartKey: preset === "custom" && from ? from : undefined,
      customEndKey: preset === "custom" && to ? to : undefined,
      search: "",
    };
  }, [searchParams]);

  const controller = useHistoryController(initialFilter);
  const [searchText, setSearchText] = useState(controller.filter.search);
  const [partySearch, setPartySearch] = useState("");
  const [showAllParties, setShowAllParties] = useState(false);
  const [viewMode, setViewMode] = useState<"records" | "parties">("records");
  const [detailsEntry, setDetailsEntry] = useState<BrokeryEntry | null>(null);
  const [editEntry, setEditEntry] = useState<BrokeryEntry | null>(null);
  const [deleteEntry, setDeleteEntry] = useState<BrokeryEntry | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportPreview, setExportPreview] = useState<{ format: "csv" | "pdf"; fileName: string; blob: Blob; text?: string; previewUrl?: string } | null>(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Infinite scroll near the list end, like the app's scroll listener.
  useEffect(() => {
    const node = sentinelRef.current;
    if (node === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void controller.loadMore();
        }
      },
      { rootMargin: "250px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [controller]);

  // Reload when entries change on other tabs (entry saved / quality note saved).
  useEffect(() => {
    if (state.entriesRevision > 0 && controller.hasLoaded) {
      void controller.refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.entriesRevision]);

  async function doDelete(entry: BrokeryEntry) {
    setDeleteEntry(null);
    try {
      await controller.deleteEntry(entry.id);
      showToast("Entry deleted");
    } catch (e) {
      showToast(userMessage(e));
    }
  }

  function buildCsv(entries: BrokeryEntry[], fileName: string, partyName?: string) {
    if (entries.length === 0) {
      throw new Error("No records to export");
    }
    const columns: { label: string; value: (entry: BrokeryEntry) => string }[] = [
      { label: "Date", value: (entry) => new Date(entry.createdAt).toLocaleString() },
      { label: "Party", value: (entry) => entry.partyName },
      { label: "Buyer", value: (entry) => entry.buyer },
      { label: "Quality", value: (entry) => entry.qualityName ?? "" },
      { label: "Bags", value: (entry) => String(entry.bags) },
      { label: "Rate per bag (Rs)", value: (entry) => (Number(entry.ratePaise) / 100).toFixed(2) },
      { label: "Total amount (Rs)", value: (entry) => (Number(entry.totalAmountPaise) / 100).toFixed(2) },
      { label: "Brokery (Rs)", value: (entry) => (Number(entry.totalBrokeryPaise) / 100).toFixed(2) },
      { label: "Quality note", value: (entry) => entry.qualityNote ?? "" },
      { label: "Remarks", value: (entry) => entry.remarks },
    ];
    const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const exportPartyName = partyName ?? (entries.length === 1 ? entries[0].partyName : selectedParty?.name ?? "All parties");
    const csv = [
      [escapeCsv("BROKERY STATEMENT")].join(","),
      [escapeCsv("Broker"), escapeCsv(accountName || "Broker")].join(","),
      [escapeCsv("Party"), escapeCsv(exportPartyName)].join(","),
      "",
      columns.map(({ label }) => escapeCsv(label)).join(","),
      ...entries.map((entry) => columns.map(({ value }) => escapeCsv(value(entry))).join(",")),
    ].join("\r\n");
    return { format: "csv" as const, fileName, blob: new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }), text: csv };
  }

  function exportCsv(entries: BrokeryEntry[], fileName: string, partyName?: string) {
    try { setExportPreview(buildCsv(entries, fileName, partyName)); }
    catch (error) { showToast(userMessage(error)); }
  }

  function receiptFileName(entry: BrokeryEntry, extension: "csv" | "pdf") {
    const safeParty = entry.partyName.trim().replace(/[^a-z0-9-_]+/gi, "_").replace(/^_+|_+$/g, "") || "party";
    return `${safeParty}.${extension}`;
  }

  function buildPdf(entries: BrokeryEntry[], recoveries: RecoveryRecord[], openingBalance: bigint, fileName: string) {
    if (entries.length === 0 && recoveries.length === 0) {
      throw new Error("No records to export");
    }
    type StatementRow = { date: Date | null; ref: string; quality: string; bags: string; rate: string; debit: bigint; cash: bigint; discount: bigint };
    const rows: StatementRow[] = [
      ...entries.map((entry) => ({
        date: new Date(entry.createdAt), ref: `D-${entry.id.slice(0, 8)}`,
        quality: entry.qualityName || "",
        bags: String(entry.bags), rate: formatRupees(entry.commissionPerBagPaise),
        debit: entry.totalBrokeryPaise, cash: 0n, discount: 0n,
      })),
      ...recoveries.map((record) => ({
        date: new Date(record.paidAt), ref: `R-${record.id.slice(0, 8)}`,
        quality: "", bags: "", rate: "", debit: 0n, cash: record.amountPaise, discount: record.discountPaise,
      })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime() || a.ref.localeCompare(b.ref));
    const totalDebit = rows.reduce((total, row) => total + row.debit, 0n);
    const totalCash = rows.reduce((total, row) => total + row.cash, 0n);
    const totalDiscount = rows.reduce((total, row) => total + row.discount, 0n);
    let balance = openingBalance;
    const transactionRows = rows.map((row) => {
      balance += row.debit - row.cash - row.discount;
      return { ...row, balance };
    });
    const runningRows = [
      ...(openingBalance !== 0n ? [{ date: null, ref: "", quality: "", bags: "", rate: "", debit: 0n, cash: 0n, discount: 0n, balance: openingBalance }] : []),
      ...transactionRows,
    ];

    const ascii = (value: string) => value.normalize("NFKD").replace(/[^\x20-\x7E]/g, "?");
    const escape = (value: string) => ascii(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    const text = (x: number, y: number, value: string, size = 8, bold = false, color = "0.15 0.18 0.18") => `BT ${color} rg /${bold ? "F2" : "F1"} ${size} Tf ${x} ${y} Td (${escape(value)}) Tj ET`;
    const rect = (x: number, y: number, w: number, h: number, color: string) => `${color} rg ${x} ${y} ${w} ${h} re f`;
    const lines: string[][] = [];
    const pageSizes: number[] = [];
    let offset = 0;
    const receiptPartyName = entries.length === 1 && recoveries.length === 0 ? entries[0].partyName : null;
    const statementPartyName = receiptPartyName ?? selectedParty?.name ?? "All parties";
    const statementTitle = "BROKERY STATEMENT";
    while (offset < runningRows.length || (runningRows.length === 0 && offset === 0)) {
      const capacity = offset === 0 ? 19 : 27;
      const pageRows = runningRows.slice(offset, offset + capacity);
      pageSizes.push(pageRows.length);
      const commands: string[] = [];
      commands.push(rect(0, 515, 842, 80, "0.08 0.18 0.20"));
      commands.push(text(32, 565, statementTitle, 18, true, "1 1 1"));
      commands.push(text(32, 544, `Broker: ${ascii(accountName || "Broker").slice(0, 60)}`, 10, true, "1 1 1"));
      commands.push(text(32, 528, `Party: ${ascii(statementPartyName).slice(0, 65)}`, 10, true, "1 1 1"));
      commands.push(text(650, 560, `Generated ${new Date().toLocaleDateString()}`, 8, false, "1 1 1"));
      let tableY = 477;
      if (offset === 0) {
        const stats = [
          ["OPENING BALANCE", formatRupees(openingBalance)],
          ["BROKERAGE (DEBIT)", formatRupees(totalDebit)],
          ["CASH RECEIVED", formatRupees(totalCash)],
          ["MUNSHIANA", formatRupees(totalDiscount)],
          ["CLOSING OUTSTANDING", formatRupees(balance)],
        ];
        stats.forEach(([label, value], index) => {
          const x = 32 + index * 155;
          commands.push(rect(x, 414, 145, 48, "0.95 0.96 0.94"));
          commands.push(text(x + 10, 444, label, 7, true, "0.20 0.38 0.32"));
          commands.push(text(x + 10, 425, value, 12, true));
        });
        tableY = 390;
      }
      commands.push(rect(32, tableY - 22, 778, 22, "0.12 0.39 0.31"));
      const headers: [number, string][] = [[38,"Date"],[125,"Quality"],[390,"Bags"],[435,"Rate"],[510,"Debit"],[590,"Credit"],[660,"Munshiana"],[755,"Balance"]];
      headers.forEach(([x, value]) => commands.push(text(x, tableY - 14, value, 7, true, "1 1 1")));
      let rowY = tableY - 39;
      pageRows.forEach((row, index) => {
        if (index % 2 === 0) commands.push(rect(32, rowY - 5, 778, 18, "0.97 0.97 0.95"));
        const values: [number, string][] = [
          [38,row.date?.toLocaleDateString() ?? ""], [125,ascii(row.quality).slice(0, 40)], [390,row.bags], [435,row.rate],
          [510,row.debit ? formatRupees(row.debit) : ""], [590,row.cash ? formatRupees(row.cash) : ""], [660,row.discount ? formatRupees(row.discount) : ""], [755,formatRupees(row.balance)],
        ];
        values.forEach(([x, value]) => commands.push(text(x, rowY, value, 7)));
        rowY -= 18;
      });
      if (offset + pageRows.length >= runningRows.length) {
        commands.push(rect(32, rowY - 9, 778, 1, "0.55 0.59 0.56"));
        commands.push(text(125, rowY - 25, "TOTALS / CLOSING BALANCE", 8, true));
        commands.push(text(510, rowY - 25, formatRupees(totalDebit), 8, true));
        commands.push(text(590, rowY - 25, formatRupees(totalCash), 8, true));
        commands.push(text(660, rowY - 25, formatRupees(totalDiscount), 8, true));
        commands.push(text(755, rowY - 25, formatRupees(balance), 8, true));
      }
      commands.push(text(760, 18, `Page ${lines.length + 1}`, 7, false, "0.4 0.4 0.4"));
      lines.push(commands);
      offset += pageRows.length;
      if (runningRows.length === 0 || offset >= runningRows.length) break;
    }

    const objects: string[] = [];
    const pageIds = lines.map((_, index) => 5 + index * 2);
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
    objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
    objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";
    lines.forEach((commands, index) => {
      const pageId = pageIds[index];
      const streamId = pageId + 1;
      const stream = commands.join("\n");
      objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamId} 0 R >>`;
      objects[streamId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    });
    let pdfDocument = "%PDF-1.4\n";
    const offsets = [0];
    for (let id = 1; id < objects.length; id++) {
      offsets[id] = pdfDocument.length;
      pdfDocument += `${id} 0 obj\n${objects[id]}\nendobj\n`;
    }
    const xrefOffset = pdfDocument.length;
    pdfDocument += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id++) pdfDocument += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
    pdfDocument += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    const blob = new Blob([pdfDocument], { type: "application/pdf" });
    return { format: "pdf" as const, fileName, blob, previewUrl: URL.createObjectURL(blob) };
  }

  function exportPdf(entries: BrokeryEntry[], recoveries: RecoveryRecord[], openingBalance: bigint, fileName: string) {
    try { setExportPreview(buildPdf(entries, recoveries, openingBalance, fileName)); }
    catch (error) { showToast(userMessage(error)); }
  }

  async function fetchAllEntries(historyFilter: typeof filter) {
    const result: BrokeryEntry[] = [];
    let cursor: Cursor | null = null;
    while (true) {
      const page = await fetchHistoryPage(historyFilter, cursor);
      result.push(...page);
      if (page.length < 30) break;
      const last = page[page.length - 1];
      cursor = { createdAtIso: new Date(last.createdAt).toISOString(), id: last.id };
    }
    return result;
  }

  async function exportFiltered(format: "csv" | "pdf") {
    if (exporting) return;
    setExporting(true);
    try {
      const allEntries = await fetchAllEntries(filter);
      const safeParty = (selectedParty?.name ?? "all_parties").replace(/[^a-z0-9-_]+/gi, "_");
      if (format === "csv") exportCsv(allEntries, `ledger_${safeParty}_${filter.preset}.csv`);
      else {
        const historicalFilter = { ...filter, preset: "all" as const, customStartKey: undefined, customEndKey: undefined };
        const historicalEntries = filter.preset === "all" ? allEntries : await fetchAllEntries(historicalFilter);
        const partyIds = new Set(historicalEntries.map((entry) => entry.partyId));
        if (filter.partyId) partyIds.add(filter.partyId);
        const recoveryGroups = await Promise.all([...partyIds].map((partyId) => fetchRecoveryHistory(partyId)));
        const allRecoveries = recoveryGroups.flat();
        const range = resolveUtcRange(filter);
        const isInRange = (date: string) => !range || (date >= range[0] && date <= range[1]);
        const reportRecoveries = allRecoveries.filter((record) => isInRange(record.paidAt));
        const openingEntries = range ? historicalEntries.filter((entry) => entry.createdAt < range[0]) : [];
        const openingRecoveries = range ? allRecoveries.filter((record) => record.paidAt < range[0]) : [];
        const openingBalance = openingEntries.reduce((total, entry) => total + entry.totalBrokeryPaise, 0n)
          - openingRecoveries.reduce((total, record) => total + record.amountPaise + record.discountPaise, 0n);
        exportPdf(allEntries, reportRecoveries, openingBalance, `ledger_${safeParty}_${filter.preset}.pdf`);
      }
    } catch (error) {
      showToast(userMessage(error));
    } finally {
      setExporting(false);
    }
  }

  async function shareEntries(entries: BrokeryEntry[], title: string) {
    try {
      const text = entries.map((entry) => [
        `Party: ${entry.partyName}`,
        `Date: ${new Date(entry.createdAt).toLocaleString()}`,
        `Buyer: ${entry.buyer || "—"}`,
        `Quality: ${entry.qualityName || "—"}`,
        `Bags: ${entry.bags}`,
        `Rate per bag: ${formatRupees(entry.commissionPerBagPaise)}`,
        `Brokery: ${formatRupees(entry.totalBrokeryPaise)}`,
        entry.remarks ? `Remarks: ${entry.remarks}` : "",
      ].filter(Boolean).join("\n")).join("\n\n──────────\n\n");
      if (typeof navigator.share === "function") await navigator.share({ title, text });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); showToast("Ledger copied to clipboard"); }
      else showToast("Sharing is not available in this browser");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      showToast(userMessage(error));
    }
  }

  function downloadPreview() {
    if (!exportPreview) return;
    const url = exportPreview.previewUrl ?? URL.createObjectURL(exportPreview.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = exportPreview.fileName;
    anchor.click();
    if (!exportPreview.previewUrl) URL.revokeObjectURL(url);
    setExportPreview(null);
  }

  function closeExportPreview() {
    if (exportPreview?.previewUrl) URL.revokeObjectURL(exportPreview.previewUrl);
    setExportPreview(null);
  }

  async function shareAllEntries() {
    if (exporting) return;
    setExporting(true);
    try { await shareEntries(await fetchAllEntries(filter), "Brokerage Hisab ledger"); }
    catch (error) { showToast(userMessage(error)); }
    finally { setExporting(false); }
  }

  const filter = controller.filter;
  const items = controller.items;
  const rangeLabel = customRangeLabel(filter);
  const historyParties = [...state.parties, ...state.archivedParties].sort((a, b) => a.name.localeCompare(b.name));
  const visibleParties = historyParties.filter((party) => party.name.toLocaleLowerCase().includes(partySearch.trim().toLocaleLowerCase()));
  const displayedParties = partySearch.trim() || showAllParties ? visibleParties : visibleParties.slice(0, 6);
  const selectedParty = historyParties.find((party) => party.id === filter.partyId);
  const qualityCounts = items.reduce((counts, entry) => {
    if (entry.qualityName) counts.set(entry.qualityName, (counts.get(entry.qualityName) ?? 0) + 1);
    return counts;
  }, new Map<string, number>());

  return (
    <div>
      <PageHeader title="Ledgers" onSignOut={signOut} email={email} name={accountName} />

      {filter.partyId !== null && (
        <button type="button" onClick={() => controller.setPartyId(null)} aria-label={t("Back to Ledgers")} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl border border-primary bg-white px-4 text-sm font-bold text-primary shadow-sm transition hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2">
          <ArrowLeft size={20} strokeWidth={2.75} /> {t("Back to Ledgers")}
        </button>
      )}

      <div className="mt-4">
        <div className="flex flex-wrap gap-2">
          {DATE_PRESETS.map(({ id, label }) => {
            const chipLabel = id === "custom" && rangeLabel !== null ? rangeLabel : label;
            return <ChoiceChip key={id} label={t(chipLabel)} selected={filter.preset === id} onClick={() => {
              if (id === "custom") setRangeOpen(true);
              else controller.setPreset(id);
            }} />;
          })}
        </div>
      </div>

      {filter.partyId === null && (
        <div className="mt-4 flex items-center gap-2">
          <span className="text-sm font-medium text-black/55">{t("View as")}</span>
          <ChoiceChip label={t("Records")} selected={viewMode === "records"} onClick={() => setViewMode("records")} />
          <ChoiceChip label={t("Parties")} selected={viewMode === "parties"} onClick={() => setViewMode("parties")} />
        </div>
      )}

      {filter.partyId === null && viewMode === "parties" ? (
        <section className="mt-5">
          <div className="mb-4 rounded-2xl bg-primary p-5 text-white shadow-sm">
            <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15"><Users size={22} /></span><div><h2 className="text-lg font-bold">{t("Party filter")}</h2><p className="text-sm text-white/75">{t("Choose a party to filter this report.")}</p></div></div>
            <div className="mt-4 flex items-center gap-2 text-xs text-white/75"><Users size={15} /> {historyParties.length} {historyParties.length === 1 ? "party" : "parties"} · {controller.summary.totalCount} matching records</div>
          </div>
          <div className="relative mb-4">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
            <TextInput value={partySearch} placeholder={t("Search parties")} className="pl-10 pr-10" onChange={(event) => setPartySearch(event.target.value)} />
            {partySearch !== "" && <IconButton title={t("Clear party search")} className="absolute right-1 top-1/2 -translate-y-1/2" onClick={() => setPartySearch("")}><X size={16} /></IconButton>}
          </div>
          {state.isLoading && historyParties.length === 0 ? (
            <div className="grid place-items-center py-8"><Spinner /></div>
          ) : state.storeError && historyParties.length === 0 ? (
            <Card className="p-4"><p className="text-sm text-danger">{state.storeError}</p><button className="mt-2 text-sm font-medium text-primary" onClick={() => void state.refresh()}>{t("Retry")}</button></Card>
          ) : historyParties.length === 0 ? (
            <p className="py-8 text-center text-sm text-black/55">{t("No parties yet. Add the first party from Entry.")}</p>
          ) : visibleParties.length === 0 ? (
            <p className="py-8 text-center text-sm text-black/55">{t("No parties match")} “{partySearch}”.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {displayedParties.map((party) => (
                <button key={party.id} type="button" onClick={() => controller.setPartyId(party.id)} className="group rounded-2xl border border-black/8 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                  <span className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Users size={19} /></span><span className="min-w-0 flex-1"><span className="block truncate font-semibold text-black/85">{party.name}</span><span className="mt-0.5 block text-xs text-black/50">{state.archivedParties.some((item) => item.id === party.id) ? t("Archived party") : t("View party ledger")}</span></span><ChevronRight size={18} className="text-black/35 transition group-hover:translate-x-0.5 group-hover:text-primary" /></span>
                </button>
              ))}
            </div>
          )}
          {!partySearch.trim() && visibleParties.length > 6 && (
            <button type="button" onClick={() => setShowAllParties((shown) => !shown)} className="mt-3 h-10 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary-soft">
              {showAllParties ? t("Show fewer") : `${t("View all")} ${visibleParties.length} ${t("Parties")}`}
            </button>
          )}
        </section>
      ) : (
      <>
      <div className="mt-4 rounded-2xl bg-primary p-4 text-white shadow-sm sm:p-5">
        <h2 className="text-xl font-bold">{selectedParty?.name ?? items[0]?.partyName ?? t("Party")} {t("ledger")}</h2>
        <p className="mt-1 text-sm text-white/75">{t("Transactions, quality, bags, and payments in one place.")}</p>
      </div>
      <div className="mt-3">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
          <TextInput
            value={searchText}
            placeholder={t("Search buyer, quality, or date")}
            className="pl-10 pr-10"
            onChange={(e) => {
              setSearchText(e.target.value);
              controller.setSearch(e.target.value);
            }}
          />
          {filter.search !== "" && (
            <IconButton
              title={t("Clear search")}
              className="absolute right-1 top-1/2 -translate-y-1/2"
              onClick={() => {
                setSearchText("");
                controller.setSearch("");
              }}
            >
              <X size={16} />
            </IconButton>
          )}
        </div>

      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <LedgerStat icon={<CalendarDays size={16} />} label={t("Entries")} value={String(controller.summary.totalCount)} />
        <LedgerStat icon={<Package size={16} />} label={t("Bags")} value={String(controller.summary.totalBags)} />
        <LedgerStat icon={<Wallet size={16} />} label={t("Brokery")} value={formatRupees(controller.summary.totalBrokeryPaise)} highlight />
      </div>
      {qualityCounts.size > 0 && <div className="mt-3 flex flex-wrap gap-2">{[...qualityCounts].map(([name, count]) => <span key={name} className="rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">{name} · {count}</span>)}</div>}

      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => void shareAllEntries()} disabled={exporting || items.length === 0} className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary/25 bg-white px-3 text-sm font-medium text-primary transition hover:bg-primary-soft disabled:opacity-50"><Share2 size={16} /> Share all</button>
        <button type="button" onClick={() => void exportFiltered("csv")} disabled={exporting || items.length === 0} className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary/25 bg-white px-3 text-sm font-medium text-primary transition hover:bg-primary-soft disabled:opacity-50"><Download size={16} /> {exporting ? t("Preparing…") : t("Export CSV")}</button>
        <button type="button" onClick={() => void exportFiltered("pdf")} disabled={exporting || items.length === 0} className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary/25 bg-white px-3 text-sm font-medium text-primary transition hover:bg-primary-soft disabled:opacity-50"><Download size={16} /> {exporting ? t("Preparing…") : t("Export PDF")}</button>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {items.map((entry) => {
          const title = entry.partyDeleted
            ? `${entry.partyName} (Archived)`
            : entry.partyName;
          return (
            <Card key={entry.id} className="overflow-hidden shadow-sm transition hover:shadow-md">
              <div className="flex items-center gap-2 border-l-4 border-primary/40 py-3 pl-3 pr-2 sm:py-4 sm:pl-4">
                <button
                  type="button"
                  onClick={() => setDetailsEntry(entry)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-sm font-semibold text-black/87">{entry.bags} bags</div>
                  <div className="mt-1 flex items-center gap-1 text-xs text-black/50"><CalendarDays size={13} /> {formatShortDate(new Date(entry.createdAt))}</div>
                  {(entry.buyer || entry.qualityName) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {entry.buyer && <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] text-black/60">Buyer: {entry.buyer}</span>}{entry.qualityName && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] text-primary">{entry.qualityName}</span>}
                    </div>
                  )}
                </button>

                <div className="shrink-0 rounded-xl bg-primary-soft px-2.5 py-2 text-right sm:px-3">
                  <div className="text-xs text-primary/70">Brokery</div>
                  <div className="text-sm font-bold text-primary">{formatRupees(entry.totalBrokeryPaise)}</div>
                </div>

                <EntryMenu
                  onEdit={() => setEditEntry(entry)}
                  onDelete={() => setDeleteEntry(entry)}
                  onExportCsv={() => exportCsv([entry], receiptFileName(entry, "csv"))}
                  onExportPdf={() => exportPdf([entry], [], 0n, receiptFileName(entry, "pdf"))}
                  onShare={() => void shareEntries([entry], `${entry.partyName} ledger entry`)}
                />
              </div>
            </Card>
          );
        })}

        {controller.isLoadingInitial && !controller.hasLoaded ? (
          <div className="grid place-items-center py-10">
            <Spinner />
          </div>
        ) : controller.error !== null && items.length === 0 ? (
          <Card className="p-4">
            <p className="text-[15px] text-black/70">{controller.error}</p>
            <button
              type="button"
              onClick={() => void controller.refresh()}
              className="mt-1 h-10 rounded-xl px-3 text-sm font-medium text-primary hover:bg-primary-soft"
            >
              Retry
            </button>
          </Card>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-black/55">{t("No entries found")}</p>
        ) : controller.isLoadingMore ? (
          <div className="grid place-items-center py-5">
            <Spinner size={22} />
          </div>
        ) : controller.error !== null ? (
          <div className="grid place-items-center py-3">
            <button
              type="button"
              onClick={() => void controller.loadMore()}
              className="rounded-xl px-3 py-2 text-sm font-medium text-primary hover:bg-primary-soft"
            >
              {controller.error} â€¢ Retry
            </button>
          </div>
        ) : (
          <div ref={sentinelRef} className="h-1" />
        )}
      </div>
      </>
      )}

      {filter.partyId !== null && (
        <section className="mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">{selectedParty?.name ?? "Party"} records · {controller.summary.totalCount}</h2>
            <button type="button" onClick={() => controller.setPartyId(null)} className="rounded-xl px-3 py-2 text-sm font-medium text-primary hover:bg-primary-soft">{t("Clear party filter")}</button>
          </div>
        </section>
      )}

      <DateRangeModal
        open={rangeOpen}
        initialStartKey={filter.customStartKey}
        initialEndKey={filter.customEndKey}
        defaultDaysAgo={6}
        onCancel={() => setRangeOpen(false)}
        onSave={(startKey, endKey) => {
          setRangeOpen(false);
          controller.setCustomRange(startKey, endKey);
        }}
      />

      {exportPreview && <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/50 md:items-center" role="dialog" aria-modal="true" aria-label="Export preview">
        <div className="flex max-h-[94dvh] w-full max-w-5xl flex-col rounded-t-2xl bg-white p-4 shadow-2xl md:max-h-[90vh] md:rounded-2xl md:p-5">
          <div className="mb-3 flex items-center gap-3"><div className="min-w-0 flex-1"><h2 className="text-lg font-bold">Preview {exportPreview.format.toUpperCase()}</h2><p className="truncate text-xs text-black/50">{exportPreview.fileName}</p></div><IconButton title="Close preview" onClick={closeExportPreview}><X size={20} /></IconButton></div>
          <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-black/10 bg-slate-50">
            {exportPreview.format === "pdf" && exportPreview.previewUrl ? <iframe title="PDF export preview" src={exportPreview.previewUrl} className="h-[65dvh] w-full bg-white" /> : <div className="max-h-[65dvh] overflow-auto bg-white p-3"><table className="min-w-full border-collapse text-left text-xs"><tbody>{(exportPreview.text ?? "").split("\r\n").filter(Boolean).map((row, index) => <tr key={index} className={index < 3 ? "bg-primary-soft font-semibold" : index === 3 ? "bg-primary text-white" : index % 2 ? "bg-white" : "bg-slate-50"}>{row.split(",").map((cell, cellIndex) => <td key={cellIndex} className="max-w-64 border border-black/10 px-2 py-1.5">{cell.replace(/^\"|\"$/g, "").replace(/\"\"/g, "\"")}</td>)}</tr>)}</tbody></table></div>}
          </div>
          <div className="mt-3 flex justify-end gap-2"><button type="button" onClick={closeExportPreview} className="h-10 rounded-xl px-4 text-sm font-semibold text-black/60 hover:bg-black/5">Cancel</button><button type="button" onClick={downloadPreview} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90"><Download size={16} /> Download</button></div>
        </div>
      </div>}

      {detailsEntry !== null && (
        <EntryDetailsModal entry={detailsEntry} onClose={() => setDetailsEntry(null)} />
      )}

      {editEntry !== null && (
        <EditEntryModal
          entry={editEntry}
          parties={state.parties}
          controller={controller}
          onClose={() => setEditEntry(null)}
          onSaved={() => {
            setEditEntry(null);
            showToast("Entry updated");
          }}
        />
      )}

      <ConfirmDialog
        open={deleteEntry !== null}
        title={t("Delete entry?")}
        message={`Remove ${deleteEntry?.bags ?? 0} bags for ${deleteEntry?.partyName ?? ""} from history and totals?`}
        confirmLabel="Delete"
        confirmClassName="bg-danger"
        onCancel={() => setDeleteEntry(null)}
        onConfirm={() => {
          if (deleteEntry) void doDelete(deleteEntry);
        }}
      />
    </div>
  );
}

function EntryMenu({ onEdit, onDelete, onExportCsv, onExportPdf, onShare }: { onEdit: () => void; onDelete: () => void; onExportCsv: () => void; onExportPdf: () => void; onShare: () => void }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; right: number; above: boolean } | null>(null);
  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }
    const button = document.activeElement;
    const rect = button instanceof HTMLElement ? button.getBoundingClientRect() : null;
    if (!rect) return;
    const menuHeight = 232;
    setPosition({
      top: rect.bottom + menuHeight + 8 > window.innerHeight ? rect.top - 8 : rect.bottom + 8,
      right: Math.max(8, window.innerWidth - rect.right),
      above: rect.bottom + menuHeight + 8 > window.innerHeight,
    });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const dismiss = () => setOpen(false);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [open]);

  return (
    <div className="relative shrink-0">
      <IconButton title={t("More options")} onClick={toggleMenu}>
        <MoreVertical size={20} />
      </IconButton>
      {open && position !== null && typeof document !== "undefined" && createPortal(
        <>
          <div className="fixed inset-0 z-[100]" onClick={() => setOpen(false)} />
          <div
            className={`fixed z-[101] w-36 overflow-hidden rounded-xl border border-black/10 bg-white py-1 shadow-lg ${position.above ? "-translate-y-full" : ""}`}
            style={{ top: position.top, right: position.right }}
          >
            <button type="button" className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-black/5" onClick={() => { setOpen(false); onShare(); }}>
              <Share2 size={15} /> {t("Share")}
            </button>
            <button
              type="button"
              className="block w-full px-4 py-2.5 text-left text-sm hover:bg-black/5"
              onClick={() => {
                setOpen(false);
                onEdit();
              }}
            >
              {t("Edit")}
            </button>
            <button
              type="button"
              className="block w-full px-4 py-2.5 text-left text-sm hover:bg-black/5"
              onClick={() => {
                setOpen(false);
                onExportCsv();
              }}
            >
              {t("Export CSV")}
            </button>
            <button type="button" className="block w-full px-4 py-2.5 text-left text-sm hover:bg-black/5" onClick={() => { setOpen(false); onExportPdf(); }}>
              {t("Export PDF")}
            </button>
            <button
              type="button"
              className="block w-full px-4 py-2.5 text-left text-sm hover:bg-black/5"
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
            >
              {t("Delete")}
            </button>
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}

function LedgerStat({ icon, label, value, highlight = false }: { icon: React.ReactNode; label: string; value: string; highlight?: boolean }) {
  return (
    <Card className={`p-3 ${highlight ? "border-primary/20 bg-primary-soft" : ""}`}>
      <span className={`flex items-center gap-1.5 text-[11px] font-medium ${highlight ? "text-primary" : "text-black/50"}`}>{icon}{label}</span>
      <strong className={`mt-1 block truncate text-sm sm:text-base ${highlight ? "text-primary" : "text-black/85"}`} title={value}>{value}</strong>
    </Card>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}
