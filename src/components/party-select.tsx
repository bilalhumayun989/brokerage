"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { formatRupees } from "@/lib/money";
import type { Party } from "@/lib/types";
import { inputClass, Modal, ModalHeader, Spinner } from "./ui";
import { useLanguage } from "./language";

export interface PartySelectProps {
  parties: Party[];
  selectedPartyId: string | null;
  onChange: (id: string | null) => void;
  label?: string;
  hint?: string;
  emptyHint?: string;
  allowAllOption?: boolean;
  allOptionLabel?: string;
  archivedSelectedLabel?: string | null;
  showCommissionSubtitle?: boolean;
}

export function PartySelect({
  parties,
  selectedPartyId,
  onChange,
  label = "Party",
  hint = "Select party",
  emptyHint = "Add a party first",
  allowAllOption = false,
  allOptionLabel = "All parties",
  archivedSelectedLabel = null,
  showCommissionSubtitle = true,
}: PartySelectProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = useMemo(
    () => parties.find((p) => p.id === selectedPartyId) ?? null,
    [parties, selectedPartyId],
  );

  let displayText: string | null = null;
  if (selected) displayText = selected.name;
  else if (selectedPartyId !== null && archivedSelectedLabel) displayText = `${archivedSelectedLabel} (Archived)`;
  else if (allowAllOption) displayText = allOptionLabel;

  const enabled = parties.length > 0 || allowAllOption;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q === "") return parties;
    return parties.filter((p) => p.name.toLowerCase().includes(q));
  }, [parties, query]);

  return (
    <>
      <button
        type="button"
        disabled={!enabled}
        onClick={() => {
          setQuery("");
          setOpen(true);
        }}
        className={`${inputClass} flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed`}
      >
        <span className={`truncate ${displayText === null ? "text-black/40" : "text-black/87"}`}>
          {displayText === null ? t(parties.length === 0 ? emptyHint : hint) : t(displayText)}
        </span>
        <span className="flex shrink-0 items-center">
          {allowAllOption && selectedPartyId !== null && (
            <span
              role="button"
              aria-label={t("Clear party filter")}
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              className="mr-1 grid h-6 w-6 place-items-center rounded-full text-black/50 hover:bg-black/5"
            >
              <X size={16} />
            </span>
          )}
          <ChevronDown size={22} className="text-black/45" />
        </span>
      </button>
      {label !== undefined && (
        <span className="sr-only">{label}</span>
      )}

      <Modal open={open} onClose={() => setOpen(false)}>
        <ModalHeader title={t("Select party")} onClose={() => setOpen(false)} />
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-black/40" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search party name")}
            className={`${inputClass} pl-10`}
          />
        </div>
        <div className="mt-3 max-h-[55vh] overflow-y-auto">
          {allowAllOption && (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left font-semibold hover:bg-primary-soft"
            >
              <span>{t(allOptionLabel)}</span>
              {selectedPartyId === null && <Check size={20} className="text-primary" />}
            </button>
          )}
          {filtered.length === 0 && !allowAllOption && (
            <p className="py-8 text-center text-black/50">{t("No matching parties")}</p>
          )}
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onChange(p.id);
                setOpen(false);
              }}
              className="flex w-full items-start justify-between gap-3 rounded-xl px-3 py-3 text-left hover:bg-primary-soft"
            >
              <span>
                <span className="block font-semibold text-black/87">{p.name}</span>
                {showCommissionSubtitle && (
                  <span className="mt-0.5 block text-xs text-black/55">
                    {formatRupees(p.commissionPerBagPaise)} per bag
                  </span>
                )}
              </span>
              {p.id === selectedPartyId && <Check size={20} className="mt-1 text-primary" />}
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}

export function PartySelectLoading() {
  return (
    <div className="flex justify-center py-6">
      <Spinner />
    </div>
  );
}
