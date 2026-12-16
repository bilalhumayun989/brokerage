"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchPartySummary } from "@/lib/repositories/entries-repository";
import { formatRupees } from "@/lib/money";
import {
  customRangeLabel,
  DATE_PRESETS,
  type DatePreset,
} from "@/lib/history-filter";
import type { PartySummary } from "@/lib/types";
import { userMessage, useAppState, useToast } from "@/components/app-state";
import { DateRangeModal } from "@/components/date-range-modal";
import { useSignOut } from "@/components/shell";
import { Card, ChoiceChip, PageHeader, Spinner, StatBox, TextButton } from "@/components/ui";

export default function SummaryPage() {
  const router = useRouter();
  const state = useAppState();
  const { showToast } = useToast();
  const signOut = useSignOut();

  const [preset, setPreset] = useState<DatePreset>("thisMonth");
  const [customStartKey, setCustomStartKey] = useState<string | undefined>(undefined);
  const [customEndKey, setCustomEndKey] = useState<string | undefined>(undefined);
  const [rows, setRows] = useState<PartySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPartySummary({
        preset,
        customStartKey,
        customEndKey,
        partyId: null,
        search: "",
      });
      setRows(result);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setLoading(false);
    }
  }, [preset, customStartKey, customEndKey]);

  useEffect(() => {
    void load();
  }, [load]);

  // Reload when new entries are saved on the Entry/Quality tabs.
  useEffect(() => {
    if (state.entriesRevision > 0) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.entriesRevision]);

  async function openParty(row: PartySummary) {
    const params = new URLSearchParams({ party: row.partyId, preset });
    if (preset === "custom" && customStartKey && customEndKey) {
      params.set("from", customStartKey);
      params.set("to", customEndKey);
    }
    router.push(`/history?${params.toString()}`);
  }

  let totalAmount = 0n;
  let totalBrokery = 0n;
  let totalBags = 0;
  for (const row of rows) {
    totalAmount += row.totalAmountPaise;
    totalBrokery += row.totalBrokeryPaise;
    totalBags += row.totalBags;
  }

  const rangeLabel =
    preset === "custom" && customStartKey && customEndKey
      ? customRangeLabel({ preset, customStartKey, customEndKey, partyId: null, search: "" })
      : null;

  return (
    <div>
      <PageHeader title="Party Summary" onSignOut={signOut} />

      <div className="mt-4 flex flex-wrap gap-2">
        {DATE_PRESETS.map(({ id, label }) => (
          <ChoiceChip
            key={id}
            label={id === "custom" && rangeLabel !== null ? rangeLabel : label}
            selected={preset === id}
            onClick={() => {
              if (id === "custom") {
                setRangeOpen(true);
              } else {
                setPreset(id);
                setCustomStartKey(undefined);
                setCustomEndKey(undefined);
              }
            }}
          />
        ))}
      </div>

      <div className="mt-4 flex gap-3">
        <div className="flex-1">
          <StatBox label="Total amount" value={formatRupees(totalAmount)} />
        </div>
        <div className="flex-1">
          <StatBox label="Total brokery" value={formatRupees(totalBrokery)} highlight />
        </div>
      </div>
      <p className="mt-2 text-xs text-black/55">
        {rows.length} parties • {totalBags} bags
      </p>

      <div className="mt-4 flex flex-col gap-2">
        {loading && rows.length === 0 ? (
          <div className="grid place-items-center py-10">
            <Spinner />
          </div>
        ) : error !== null && rows.length === 0 ? (
          <Card className="p-4">
            <p className="text-[15px] text-black/70">{error}</p>
            <TextButton onClick={() => void load()}>Retry</TextButton>
          </Card>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-black/55">No entries in this period</p>
        ) : (
          rows.map((row) => {
            const title = row.partyDeleted
              ? `${row.partyName} (Archived)`
              : row.partyName;
            return (
              <Card key={row.partyId}>
                <button
                  type="button"
                  onClick={() => void openParty(row)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-black/87">{title}</span>
                    <span className="mt-0.5 block text-xs text-black/55">
                      {row.entryCount} entries • {row.totalBags} bags
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-bold text-primary">
                      {formatRupees(row.totalBrokeryPaise)}
                    </span>
                    <span className="block text-xs text-black/54">
                      Amt {formatRupees(row.totalAmountPaise)}
                    </span>
                  </span>
                </button>
              </Card>
            );
          })
        )}
      </div>

      <DateRangeModal
        open={rangeOpen}
        initialStartKey={customStartKey}
        initialEndKey={customEndKey}
        defaultDaysAgo={29}
        onCancel={() => setRangeOpen(false)}
        onSave={(startKey, endKey) => {
          setRangeOpen(false);
          setPreset("custom");
          setCustomStartKey(startKey);
          setCustomEndKey(endKey);
        }}
      />
    </div>
  );
}
