"use client";

import { useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { AppConstants } from "@/lib/constants";
import { mapError } from "@/lib/error-mapper";
import { formatRupees, toInputString } from "@/lib/money";
import {
  filterDecimalInput,
  filterDigitsInput,
  parseValidCommission,
  validatePartyName,
} from "@/lib/validators";
import type { Party } from "@/lib/types";
import { userMessage, useAppState, useToast } from "@/components/app-state";
import { useAccountEmail, useAccountName, useSignOut } from "@/components/shell";
import { useLanguage } from "@/components/language";
import {
  Card,
  ChoiceChip,
  ConfirmDialog,
  FilledButton,
  IconButton,
  Modal,
  ModalHeader,
  PageHeader,
  SmallFilledButton,
  Spinner,
  TextButton,
  TextInput,
} from "@/components/ui";

const FIFTY_PAISE = 5000n;
const HUNDRED_PAISE = 10000n;

function commissionFromChoice(choice: number, custom: string): bigint | null {
  if (choice === 0) return FIFTY_PAISE;
  if (choice === 1) return HUNDRED_PAISE;
  return parseValidCommission(custom);
}

function EditPartyModal({
  party,
  onClose,
  onSaved,
}: {
  party: Party;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { updateParty } = useAppState();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [name, setName] = useState(party.name);
  const [custom, setCustom] = useState(
    party.commissionPerBagPaise === FIFTY_PAISE || party.commissionPerBagPaise === HUNDRED_PAISE
      ? ""
      : toInputString(party.commissionPerBagPaise),
  );
  const [choice, setChoice] = useState<number>(
    party.commissionPerBagPaise === FIFTY_PAISE
      ? 0
      : party.commissionPerBagPaise === HUNDRED_PAISE
        ? 1
        : 2,
  );
  const [saving, setSaving] = useState(false);

  async function save() {
    const nameErr = validatePartyName(name);
    const commPaise = commissionFromChoice(choice, custom);
    if (nameErr !== null) {
      showToast(nameErr);
      return;
    }
    if (commPaise === null) {
      showToast("Enter a valid brokery per bag");
      return;
    }
    setSaving(true);
    try {
      await updateParty(party.id, name, commPaise);
      onSaved();
    } catch (e) {
      showToast(userMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose}>
      <ModalHeader title={t("Edit party")} onClose={onClose} />
      <div className="flex flex-col gap-4">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-black/60">{t("Party name")}</span>
          <TextInput
            value={name}
            disabled={saving}
            maxLength={AppConstants.maxPartyNameLength}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <div>
          <div className="mb-2 text-[14px] font-semibold">{t("Brokery per bag")}</div>
          <div className="flex flex-wrap gap-2">
            {["50", "100", "Other"].map((label, i) => (
              <ChoiceChip
                key={label}
                label={t(label)}
                selected={choice === i}
                disabled={saving}
                onClick={() => setChoice(i)}
              />
            ))}
          </div>
        </div>

        {choice === 2 && (
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">
              Custom amount per bag
            </span>
            <TextInput
              inputMode="decimal"
              value={custom}
              disabled={saving}
              onChange={(e) =>
                setCustom(filterDecimalInput(e.target.value, { decimalRange: 2, maxIntegerDigits: 7 }))
              }
            />
          </label>
        )}

        <p className="text-xs text-black/54">
          Changes apply to future entries only. Past entries keep their saved brokery rate.
        </p>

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

function ArchivedPartiesModal({ onClose }: { onClose: () => void }) {
  const { archivedParties, restoreParty, permanentlyDeleteParty } = useAppState();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [deleteTarget, setDeleteTarget] = useState<Party | null>(null);

  async function restore(party: Party) {
    try {
      await restoreParty(party.id);
      showToast("Party restored");
    } catch (e) {
      showToast(userMessage(e));
    }
  }

  async function permanentlyDelete(party: Party) {
    setDeleteTarget(null);
    try {
      await permanentlyDeleteParty(party.id);
      showToast("Party and history permanently deleted");
    } catch (e) {
      showToast(userMessage(e));
    }
  }

  return (
    <>
      <Modal open onClose={onClose}>
        <ModalHeader title={t("Archived parties")} onClose={onClose} />
        <div className="max-h-[55vh] overflow-y-auto">
          {archivedParties.length === 0 ? (
            <p className="py-8 text-center text-black/55">{t("No archived parties")}</p>
          ) : (
            archivedParties.map((party) => (
              <div
                key={party.id}
                className="flex items-center justify-between gap-2 border-b border-black/8 py-2 last:border-b-0"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-black/87">{party.name}</div>
                  <div className="text-xs text-black/55">
                    {formatRupees(party.commissionPerBagPaise)} {t("per bag")}
                  </div>
                </div>
                <div className="flex shrink-0">
                  <IconButton title={t("Restore party")} onClick={() => void restore(party)}>
                    <ArchiveRestore size={20} />
                  </IconButton>
                  <IconButton
                    title={t("Delete party and all history permanently")}
                    onClick={() => setDeleteTarget(party)}
                  >
                    <Trash2 size={20} />
                  </IconButton>
                </div>
              </div>
            ))
          )}
        </div>
        <div className="mt-4 flex justify-end">
          <TextButton onClick={onClose}>{t("Close")}</TextButton>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={t("Delete party and history permanently?")}
        message={`This will permanently delete ${deleteTarget?.name ?? ""}, all its history entries, quality notes, and audit details. This cannot be undone.`}
        confirmLabel="Delete permanently"
        confirmClassName="bg-danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void permanentlyDelete(deleteTarget);
        }}
      />
    </>
  );
}

export default function PartiesPage() {
  const state = useAppState();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const signOut = useSignOut();
  const email = useAccountEmail();
  const accountName = useAccountName();
  const [name, setName] = useState("");
  const [custom, setCustom] = useState("");
  const [choice, setChoice] = useState(0);
  const [saving, setSaving] = useState(false);
  const [editTarget, setEditTarget] = useState<Party | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Party | null>(null);
  const [showArchive, setShowArchive] = useState(false);

  async function save() {
    const nameErr = validatePartyName(name);
    const commPaise = commissionFromChoice(choice, custom);
    if (nameErr !== null) {
      showToast(nameErr);
      return;
    }
    if (commPaise === null) {
      showToast("Enter a valid brokery per bag");
      return;
    }
    setSaving(true);
    try {
      await state.addParty(name, commPaise);
      setName("");
      setCustom("");
      setChoice(0);
      showToast("Party added");
    } catch (e) {
      showToast(userMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function archive(party: Party) {
    setArchiveTarget(null);
    try {
      await state.archiveParty(party.id);
      showToast("Party archived");
    } catch (e) {
      showToast(userMessage(e));
    }
  }

  const parties = state.parties;
  const showInitialLoader = state.isLoading && !state.hasLoaded;
  const showError = state.storeError !== null && parties.length === 0;

  return (
    <div>
      <PageHeader title="Add Party" onSignOut={signOut} email={email} name={accountName} />

      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-4">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">
              Party name
            </span>
            <TextInput
              value={name}
              disabled={saving}
              maxLength={AppConstants.maxPartyNameLength}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <div>
            <div className="mb-2 text-[14px] font-semibold">{t("Brokery per bag")}</div>
            <div className="flex flex-wrap gap-2">
              {["50", "100", "Other"].map((label, i) => (
                <ChoiceChip
                  key={label}
                label={t(label)}
                  selected={choice === i}
                  disabled={saving}
                  onClick={() => setChoice(i)}
                />
              ))}
            </div>
          </div>

          {choice === 2 && (
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-black/60">
                Custom amount per bag
              </span>
              <TextInput
                inputMode="decimal"
                value={custom}
                disabled={saving}
                onChange={(e) =>
                  setCustom(
                    filterDecimalInput(e.target.value, { decimalRange: 2, maxIntegerDigits: 7 }),
                  )
                }
              />
            </label>
          )}

          <FilledButton disabled={saving} onClick={() => void save()}>
            {saving ? t("Saving…") : t("Save party")}
          </FilledButton>
        </div>
      </Card>

      <div className="mt-6 mb-2 flex items-center">
        <h2 className="flex-1 text-[16px] font-semibold">{t("Parties")}</h2>
        <IconButton
          title={t("Refresh parties")}
          disabled={state.isLoading}
          onClick={() => void state.refresh()}
        >
          <RefreshCw size={18} />
        </IconButton>
        <IconButton
          title={`${t("Archived parties")} (${state.archivedParties.length})`}
          onClick={() => setShowArchive(true)}
        >
          <Archive size={18} />
        </IconButton>
      </div>

      {showInitialLoader ? (
        <div className="grid place-items-center py-8">
          <Spinner />
        </div>
      ) : showError ? (
        <Card className="p-4">
          <p className="text-[15px] text-black/70">{state.storeError}</p>
          <TextButton onClick={() => void state.refresh()}>{t("Retry")}</TextButton>
        </Card>
      ) : parties.length === 0 ? (
        <p className="py-8 text-center text-black/55">{t("No parties yet")}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {parties.map((party) => (
            <Card key={party.id}>
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-black/87">{party.name}</div>
                  <div className="text-xs text-black/55">
                    {formatRupees(party.commissionPerBagPaise)} per bag
                  </div>
                </div>
                <div className="flex shrink-0">
                  <IconButton title={t("Edit party")} onClick={() => setEditTarget(party)}>
                    <Pencil size={20} />
                  </IconButton>
                  <IconButton title={t("Archive party")} onClick={() => setArchiveTarget(party)}>
                    <Trash2 size={20} />
                  </IconButton>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editTarget !== null && (
        <EditPartyModal
          party={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            setEditTarget(null);
            showToast("Party updated");
          }}
        />
      )}

      <ConfirmDialog
        open={archiveTarget !== null}
        title={t("Archive party?")}
        message={`${archiveTarget?.name ?? ""} will be hidden from new entries. Past entries remain in history.`}
        confirmLabel="Archive"
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) void archive(archiveTarget);
        }}
      />

      {showArchive && <ArchivedPartiesModal onClose={() => setShowArchive(false)} />}
    </div>
  );
}
