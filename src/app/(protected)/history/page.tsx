"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MoreVertical, Search, X } from "lucide-react";
import { formatRupees } from "@/lib/money";
import { formatEntryDate } from "@/lib/date";
import {
  customRangeLabel,
  DATE_PRESETS,
  type DatePreset,
} from "@/lib/history-filter";
import type { BrokeryEntry } from "@/lib/types";
import { userMessage, useAppState, useToast } from "@/components/app-state";
import { DateRangeModal } from "@/components/date-range-modal";
import { EditEntryModal, EntryDetailsModal } from "@/components/entry-modals";
import { PartySelect } from "@/components/party-select";
import { useSignOut } from "@/components/shell";
import { useHistoryController } from "@/components/use-history-controller";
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
  const [detailsEntry, setDetailsEntry] = useState<BrokeryEntry | null>(null);
  const [editEntry, setEditEntry] = useState<BrokeryEntry | null>(null);
  const [deleteEntry, setDeleteEntry] = useState<BrokeryEntry | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);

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

  const filter = controller.filter;
  const items = controller.items;
  const rangeLabel = customRangeLabel(filter);

  return (
    <div>
      <PageHeader title="History" onSignOut={signOut} />

      <div className="mt-3">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
          <TextInput
            value={searchText}
            placeholder="Search party name"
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

        <div className="mt-2.5">
          <span className="mb-1.5 block text-[13px] font-medium text-black/60">
            Filter by party
          </span>
          <PartySelect
            parties={state.parties}
            selectedPartyId={filter.partyId}
            allowAllOption
            label="Filter by party"
            showCommissionSubtitle={false}
            onChange={(id) => controller.setPartyId(id)}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {DATE_PRESETS.map(({ id, label }) => {
            const chipLabel =
              id === "custom" && rangeLabel !== null ? rangeLabel : label;
            const selected = filter.preset === id;
            return (
              <ChoiceChip
                key={id}
                label={chipLabel}
                selected={selected}
                onClick={() => {
                  if (id === "custom") setRangeOpen(true);
                  else controller.setPreset(id);
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Summary strip */}
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-black/55">
        <span>{controller.summary.totalCount} entries</span>
        <span>{controller.summary.totalBags} bags</span>
        <span>Amount {formatRupees(controller.summary.totalAmountPaise)}</span>
        <span className="font-semibold text-primary">
          Brokery {formatRupees(controller.summary.totalBrokeryPaise)}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-2">
        {items.map((entry) => {
          const title = entry.partyDeleted
            ? `${entry.partyName} (Archived)`
            : entry.partyName;
          return (
            <Card key={entry.id}>
              <div className="flex items-center gap-2 py-3 pl-4 pr-2">
                <button
                  type="button"
                  onClick={() => setDetailsEntry(entry)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-[15px] font-semibold text-black/87">{title}</div>
                  <div className="text-xs text-black/55">
                    {entry.bags} bags × {formatRupees(entry.ratePaise)}
                  </div>
                  <div className="text-xs text-black/45">
                    {formatEntryDate(new Date(entry.createdAt))}
                  </div>
                </button>

                <div className="shrink-0 text-right">
                  <div className="font-bold">{formatRupees(entry.totalAmountPaise)}</div>
                  <div className="text-xs text-primary">
                    Brokery {formatRupees(entry.totalBrokeryPaise)}
                  </div>
                </div>

                <EntryMenu
                  onEdit={() => setEditEntry(entry)}
                  onDelete={() => setDeleteEntry(entry)}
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
              {controller.error} • Retry
            </button>
          </div>
        ) : (
          <div ref={sentinelRef} className="h-1" />
        )}
      </div>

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

function EntryMenu({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative shrink-0">
      <IconButton title="More options" onClick={() => setOpen((v) => !v)}>
        <MoreVertical size={20} />
      </IconButton>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-50 w-36 overflow-hidden rounded-xl border border-black/10 bg-white py-1 shadow-lg">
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
                onDelete();
              }}
            >
              Delete
            </button>
          </div>
        </>
      )}
    </div>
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
