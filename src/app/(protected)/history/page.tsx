"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, ChevronRight, Download, MoreVertical, Package, Search, Users, Wallet, X } from "lucide-react";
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
import { useSignOut } from "@/components/shell";
import { useHistoryController } from "@/components/use-history-controller";
import { fetchHistoryPage, type Cursor } from "@/lib/repositories/entries-repository";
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

  function exportCsv(entries: BrokeryEntry[], fileName: string) {
    if (entries.length === 0) {
      showToast("No records to export");
      return;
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
    ];
    const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const csv = [columns.map(({ label }) => escapeCsv(label)).join(","), ...entries.map((entry) => columns.map(({ value }) => escapeCsv(value(entry))).join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function exportPdf(entries: BrokeryEntry[], fileName: string) {
    if (entries.length === 0) {
      showToast("No records to export");
      return;
    }
    const ascii = (value: string) => value.normalize("NFKD").replace(/[^\x20-\x7E]/g, "?");
    const pdfText = (value: string) => ascii(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    const lines = [
      "Brokery Ledger Report",
      `Generated: ${new Date().toLocaleString()}`,
      "",
      "Date | Party | Buyer | Quality | Bags | Rate (Rs) | Total (Rs) | Brokery (Rs)",
      "-".repeat(108),
      ...entries.map((entry) => [
        new Date(entry.createdAt).toLocaleDateString(), entry.partyName, entry.buyer || "-", entry.qualityName || "-",
        String(entry.bags), (Number(entry.ratePaise) / 100).toFixed(2),
        (Number(entry.totalAmountPaise) / 100).toFixed(2), (Number(entry.totalBrokeryPaise) / 100).toFixed(2),
      ].join(" | ")),
    ];
    const pages: string[][] = [];
    for (let index = 0; index < lines.length; index += 42) pages.push(lines.slice(index, index + 42));

    const objects: string[] = [];
    const pageIds = pages.map((_, index) => 4 + index * 2);
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
    objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>";
    pages.forEach((pageLines, pageIndex) => {
      const pageId = pageIds[pageIndex];
      const streamId = pageId + 1;
      const commands = pageLines.map((line, lineIndex) => `BT /F1 ${lineIndex < 2 ? 10 : 8} Tf 32 ${800 - lineIndex * 17} Td (${pdfText(line.slice(0, 130))}) Tj ET`).join("\n");
      objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R >>`;
      objects[streamId] = `<< /Length ${commands.length} >>\nstream\n${commands}\nendstream`;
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
    const url = URL.createObjectURL(new Blob([pdfDocument], { type: "application/pdf" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function exportFiltered(format: "csv" | "pdf") {
    if (exporting) return;
    setExporting(true);
    try {
      const allEntries: BrokeryEntry[] = [];
      let cursor: Cursor | null = null;
      while (true) {
        const page = await fetchHistoryPage(filter, cursor);
        allEntries.push(...page);
        if (page.length < 30) break;
        const last = page[page.length - 1];
        cursor = { createdAtIso: new Date(last.createdAt).toISOString(), id: last.id };
      }
      const safeParty = (selectedParty?.name ?? "all_parties").replace(/[^a-z0-9-_]+/gi, "_");
      if (format === "csv") exportCsv(allEntries, `ledger_${safeParty}_${filter.preset}.csv`);
      else exportPdf(allEntries, `ledger_${safeParty}_${filter.preset}.pdf`);
    } catch (error) {
      showToast(userMessage(error));
    } finally {
      setExporting(false);
    }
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
      <PageHeader title="Ledgers" onSignOut={signOut} />

      {filter.partyId !== null && (
        <button type="button" onClick={() => controller.setPartyId(null)} aria-label="Back to Ledgers" className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl border border-primary bg-white px-4 text-sm font-bold text-primary shadow-sm transition hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2">
          <ArrowLeft size={20} strokeWidth={2.75} /> Back to Ledgers
        </button>
      )}

      <div className="mt-4">
        <div className="flex flex-wrap gap-2">
          {DATE_PRESETS.map(({ id, label }) => {
            const chipLabel = id === "custom" && rangeLabel !== null ? rangeLabel : label;
            return <ChoiceChip key={id} label={chipLabel} selected={filter.preset === id} onClick={() => {
              if (id === "custom") setRangeOpen(true);
              else controller.setPreset(id);
            }} />;
          })}
        </div>
      </div>

      {filter.partyId === null && (
        <div className="mt-4 flex items-center gap-2">
          <span className="text-sm font-medium text-black/55">View as</span>
          <ChoiceChip label="Records" selected={viewMode === "records"} onClick={() => setViewMode("records")} />
          <ChoiceChip label="Parties" selected={viewMode === "parties"} onClick={() => setViewMode("parties")} />
        </div>
      )}

      {filter.partyId === null && viewMode === "parties" ? (
        <section className="mt-5">
          <div className="mb-4 rounded-2xl bg-primary p-5 text-white shadow-sm">
            <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15"><Users size={22} /></span><div><h2 className="text-lg font-bold">Party filter</h2><p className="text-sm text-white/75">Choose a party to filter this report.</p></div></div>
            <div className="mt-4 flex items-center gap-2 text-xs text-white/75"><Users size={15} /> {historyParties.length} {historyParties.length === 1 ? "party" : "parties"} · {controller.summary.totalCount} matching records</div>
          </div>
          <div className="relative mb-4">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
            <TextInput value={partySearch} placeholder="Search parties" className="pl-10 pr-10" onChange={(event) => setPartySearch(event.target.value)} />
            {partySearch !== "" && <IconButton title="Clear party search" className="absolute right-1 top-1/2 -translate-y-1/2" onClick={() => setPartySearch("")}><X size={16} /></IconButton>}
          </div>
          {state.isLoading && historyParties.length === 0 ? (
            <div className="grid place-items-center py-8"><Spinner /></div>
          ) : state.storeError && historyParties.length === 0 ? (
            <Card className="p-4"><p className="text-sm text-danger">{state.storeError}</p><button className="mt-2 text-sm font-medium text-primary" onClick={() => void state.refresh()}>Retry</button></Card>
          ) : historyParties.length === 0 ? (
            <p className="py-8 text-center text-sm text-black/55">No parties yet. Add the first party from Entry.</p>
          ) : visibleParties.length === 0 ? (
            <p className="py-8 text-center text-sm text-black/55">No parties match “{partySearch}”.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {displayedParties.map((party) => (
                <button key={party.id} type="button" onClick={() => controller.setPartyId(party.id)} className="group rounded-2xl border border-black/8 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                  <span className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Users size={19} /></span><span className="min-w-0 flex-1"><span className="block truncate font-semibold text-black/85">{party.name}</span><span className="mt-0.5 block text-xs text-black/50">{state.archivedParties.some((item) => item.id === party.id) ? "Archived party" : "View party ledger"}</span></span><ChevronRight size={18} className="text-black/35 transition group-hover:translate-x-0.5 group-hover:text-primary" /></span>
                </button>
              ))}
            </div>
          )}
          {!partySearch.trim() && visibleParties.length > 6 && (
            <button type="button" onClick={() => setShowAllParties((shown) => !shown)} className="mt-3 h-10 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary-soft">
              {showAllParties ? "Show fewer" : `View all ${visibleParties.length} parties`}
            </button>
          )}
        </section>
      ) : (
      <>
      <div className="mt-4 rounded-2xl bg-primary p-4 text-white shadow-sm sm:p-5">
        <h2 className="text-xl font-bold">{selectedParty?.name ?? items[0]?.partyName ?? "Party"} ledger</h2>
        <p className="mt-1 text-sm text-white/75">Transactions, quality, bags, and payments in one place.</p>
      </div>
      <div className="mt-3">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
          <TextInput
            value={searchText}
            placeholder="Search buyer, quality, or date"
            className="pl-10 pr-10"
            onChange={(e) => {
              setSearchText(e.target.value);
              controller.setSearch(e.target.value);
            }}
          />
          {filter.search !== "" && (
            <IconButton
              title="Clear search"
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

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <LedgerStat icon={<CalendarDays size={16} />} label="Entries" value={String(controller.summary.totalCount)} />
        <LedgerStat icon={<Package size={16} />} label="Bags" value={String(controller.summary.totalBags)} />
        <LedgerStat icon={<Wallet size={16} />} label="Total amount" value={formatRupees(controller.summary.totalAmountPaise)} />
        <LedgerStat icon={<Wallet size={16} />} label="Brokery" value={formatRupees(controller.summary.totalBrokeryPaise)} highlight />
      </div>
      {qualityCounts.size > 0 && <div className="mt-3 flex flex-wrap gap-2">{[...qualityCounts].map(([name, count]) => <span key={name} className="rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">{name} · {count}</span>)}</div>}

      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => void exportFiltered("csv")} disabled={exporting || items.length === 0} className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary/25 bg-white px-3 text-sm font-medium text-primary transition hover:bg-primary-soft disabled:opacity-50"><Download size={16} /> {exporting ? "Preparing…" : "Export CSV"}</button>
        <button type="button" onClick={() => void exportFiltered("pdf")} disabled={exporting || items.length === 0} className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary/25 bg-white px-3 text-sm font-medium text-primary transition hover:bg-primary-soft disabled:opacity-50"><Download size={16} /> {exporting ? "Preparing…" : "Export PDF"}</button>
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
                  <div className="truncate text-sm font-semibold text-black/87">{entry.bags} bags · {formatRupees(entry.ratePaise)} / bag</div>
                  <div className="mt-1 flex items-center gap-1 text-xs text-black/50"><CalendarDays size={13} /> {formatShortDate(new Date(entry.createdAt))}</div>
                  {(entry.buyer || entry.qualityName) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {entry.buyer && <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] text-black/60">Buyer: {entry.buyer}</span>}{entry.qualityName && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] text-primary">{entry.qualityName}</span>}
                    </div>
                  )}
                </button>

                <div className="shrink-0 rounded-xl bg-black/[0.03] px-2.5 py-2 text-right sm:px-3">
                  <div className="text-sm font-bold">{formatRupees(entry.totalAmountPaise)}</div>
                  <div className="text-xs text-primary">
                    Brokery {formatRupees(entry.totalBrokeryPaise)}
                  </div>
                </div>

                <EntryMenu
                  onEdit={() => setEditEntry(entry)}
                  onDelete={() => setDeleteEntry(entry)}
                  onExportCsv={() => exportCsv([entry], `history_record_${entry.id}.csv`)}
                  onExportPdf={() => exportPdf([entry], `history_record_${entry.id}.pdf`)}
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
          <p className="py-8 text-center text-black/55">No entries found</p>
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
            <button type="button" onClick={() => controller.setPartyId(null)} className="rounded-xl px-3 py-2 text-sm font-medium text-primary hover:bg-primary-soft">Clear party filter</button>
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
        title="Delete entry?"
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

function EntryMenu({ onEdit, onDelete, onExportCsv, onExportPdf }: { onEdit: () => void; onDelete: () => void; onExportCsv: () => void; onExportPdf: () => void }) {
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
    const menuHeight = 192;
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
      <IconButton title="More options" onClick={toggleMenu}>
        <MoreVertical size={20} />
      </IconButton>
      {open && position !== null && typeof document !== "undefined" && createPortal(
        <>
          <div className="fixed inset-0 z-[100]" onClick={() => setOpen(false)} />
          <div
            className={`fixed z-[101] w-36 overflow-hidden rounded-xl border border-black/10 bg-white py-1 shadow-lg ${position.above ? "-translate-y-full" : ""}`}
            style={{ top: position.top, right: position.right }}
          >
            <button
              type="button"
              className="block w-full px-4 py-2.5 text-left text-sm hover:bg-black/5"
              onClick={() => {
                setOpen(false);
                onEdit();
              }}
            >
              Edit
            </button>
            <button
              type="button"
              className="block w-full px-4 py-2.5 text-left text-sm hover:bg-black/5"
              onClick={() => {
                setOpen(false);
                onExportCsv();
              }}
            >
              Export CSV
            </button>
            <button type="button" className="block w-full px-4 py-2.5 text-left text-sm hover:bg-black/5" onClick={() => { setOpen(false); onExportPdf(); }}>
              Export PDF
            </button>
            <button
              type="button"
              className="block w-full px-4 py-2.5 text-left text-sm hover:bg-black/5"
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
            >
              Delete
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
