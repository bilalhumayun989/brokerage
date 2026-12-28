"use client";

import { useState } from "react";
import { formatRupees, multiplyBags, toInputString } from "@/lib/money";
import {
  filterDecimalInput,
  filterDigitsInput,
  parseValidBags,
  parseValidRate,
} from "@/lib/validators";
import { formatShortDate } from "@/lib/date";
import type { BrokeryEntry, Party } from "@/lib/types";
import { PartySelect } from "./party-select";
import { Modal, ModalHeader, SmallFilledButton, TextButton, TextInput } from "./ui";
import type { HistoryController } from "./use-history-controller";
import { userMessage, useToast } from "./app-state";
import { useLanguage } from "./language";

function DetailRow({
  label,
  value,
  emphasized = false,
}: {
  label: string;
  value: string;
  emphasized?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex justify-between py-1.5">
      <span className={emphasized ? "font-bold" : "text-[15px] text-black/70"}>{t(label)}</span>
      <span className={emphasized ? "font-bold" : "text-[15px] text-black/70"}>{value}</span>
    </div>
  );
}

export function EntryDetailsModal({
  entry,
  onClose,
}: {
  entry: BrokeryEntry;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const title = entry.partyDeleted ? `${entry.partyName} (Archived)` : entry.partyName;

  return (
    <Modal open onClose={onClose}>
      <ModalHeader title={title} onClose={onClose} />
      <p className="text-xs text-black/54">{formatShortDate(new Date(entry.createdAt))}</p>

      <div className="mt-5">
        {entry.buyer.trim() !== "" && <DetailRow label="Buyer" value={entry.buyer} />}
        <DetailRow label="Bags" value={String(entry.bags)} />
        <DetailRow label="Brokery per bag" value={formatRupees(entry.commissionPerBagPaise)} />
        {entry.qualityName && <DetailRow label="Quality" value={entry.qualityName} />}
        {entry.remarks.trim() && <><h3 className="mt-3 text-[14px] font-bold">{t("Remarks")}</h3><p className="mt-1 text-[15px] text-black/70">{entry.remarks}</p></>}
        <div className="my-3 h-px bg-black/8" />
        <DetailRow label="Total brokery" value={formatRupees(entry.totalBrokeryPaise)} emphasized />
        <div className="my-3 h-px bg-black/8" />

        <h3 className="text-[14px] font-bold">{t("Party quality")}</h3>
        <p className="mt-1.5 text-[15px] text-black/70">
          {entry.partyQualityNote && entry.partyQualityNote.trim() !== ""
            ? entry.partyQualityNote.trim()
            : t("No party quality note recorded.")}
        </p>

        {entry.qualityNote !== null && entry.qualityNote.trim() !== "" && (
          <>
            <h3 className="mt-3 text-[14px] font-bold">{t("Entry quality")}</h3>
            <p className="mt-1.5 text-[15px] text-black/70">{entry.qualityNote.trim()}</p>
          </>
        )}
      </div>
    </Modal>
  );
}

export function EditEntryModal({
  entry,
  parties,
  controller,
  onClose,
  onSaved,
}: {
  entry: BrokeryEntry;
  parties: Party[];
  controller: HistoryController;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [bags, setBags] = useState(String(entry.bags));
  const [rate, setRate] = useState(toInputString(entry.ratePaise));
  const [partyId, setPartyId] = useState<string>(entry.partyId);
  const [saving, setSaving] = useState(false);

  const selectedParty = parties.find((p) => p.id === partyId) ?? null;
  const effectiveCommission = selectedParty
    ? selectedParty.commissionPerBagPaise
    : entry.commissionPerBagPaise;

  const liveBags = parseValidBags(bags) ?? 0;
  const liveRatePaise = parseValidRate(rate) ?? 0n;
  const brokery = multiplyBags(liveBags, effectiveCommission);

  async function save() {
    const bagsValue = parseValidBags(bags);
    const ratePaise = parseValidRate(rate);
    if (bagsValue === null) {
      showToast("Enter valid number of bags (1 to 1,000,000)");
      return;
    }
    if (ratePaise === null) {
      showToast("Enter a valid price per bag");
      return;
    }
    setSaving(true);
    try {
      await controller.updateEntry(entry.id, partyId, bagsValue, ratePaise);
      onSaved();
    } catch (e) {
      showToast(userMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose}>
      <ModalHeader title={t("Edit entry")} onClose={onClose} />
      <div className="flex flex-col gap-3">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-black/60">{t("Party")}</span>
          <PartySelect
            parties={parties}
            selectedPartyId={partyId}
            archivedSelectedLabel={entry.partyDeleted ? entry.partyName : null}
            onChange={(id) => {
              if (id !== null) setPartyId(id);
            }}
          />
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-black/60">
            Number of bags
          </span>
          <TextInput
            inputMode="numeric"
            value={bags}
            disabled={saving}
            onChange={(e) => setBags(filterDigitsInput(e.target.value, 7))}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-black/60">{t("Price of 1 bag")}</span>
          <TextInput
            inputMode="decimal"
            value={rate}
            disabled={saving}
            onChange={(e) =>
              setRate(filterDecimalInput(e.target.value, { decimalRange: 2, maxIntegerDigits: 9 }))
            }
          />
        </label>

        <div className="rounded-[10px] bg-surface p-3">
          <p className="font-semibold text-primary">
            Brokery: {formatRupees(brokery)} ({formatRupees(effectiveCommission)}/bag)
          </p>
        </div>

        <div className="flex justify-end gap-2">
          <TextButton onClick={onClose}>{t("Cancel")}</TextButton>
          <SmallFilledButton disabled={saving} onClick={() => void save()}>
            {saving ? t("Saving…") : t("Save")}
          </SmallFilledButton>
        </div>
      </div>
    </Modal>
  );
}
