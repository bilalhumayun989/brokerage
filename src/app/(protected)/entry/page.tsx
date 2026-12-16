"use client";

import { useEffect, useRef, useState } from "react";
import { createEntry } from "@/lib/repositories/entries-repository";
import { formatRupees, multiplyBags } from "@/lib/money";
import {
  filterDecimalInput,
  filterDigitsInput,
  parseValidBags,
  parseValidRate,
} from "@/lib/validators";
import { userMessage, useAppState, useToast } from "@/components/app-state";
import { PartySelect } from "@/components/party-select";
import { useSignOut } from "@/components/shell";
import {
  Card,
  FilledButton,
  PageHeader,
  StatBox,
  TextButton,
  TextInput,
} from "@/components/ui";

function newUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

export default function EntryPage() {
  const state = useAppState();
  const { showToast } = useToast();
  const signOut = useSignOut();

  const [bags, setBags] = useState("");
  const [rate, setRate] = useState("");
  const [selectedPartyId, setSelectedPartyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const pendingIdRef = useRef<string>(newUuid());

  const parties = state.parties;

  // Keep selection valid when the shared parties cache refreshes.
  useEffect(() => {
    if (selectedPartyId === null) return;
    if (state.hasLoaded && !parties.some((p) => p.id === selectedPartyId)) {
      setSelectedPartyId(null);
    }
  }, [parties, state.hasLoaded, selectedPartyId]);

  async function save() {
    if (saving) return;
    const party = state.findById(selectedPartyId);
    const bagsValue = parseValidBags(bags);
    const ratePaise = parseValidRate(rate);

    if (party === null) {
      showToast("Select a party");
      return;
    }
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
      const entryId = pendingIdRef.current;
      await createEntry(entryId, party.id, bagsValue, ratePaise);
      pendingIdRef.current = newUuid();
      setBags("");
      setRate("");
      state.bumpEntries();
      showToast("Entry saved");
    } catch (e) {
      // Keep typed values so retrying stays safe/idempotent.
      showToast(userMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const liveBags = parseValidBags(bags) ?? 0;
  const liveRatePaise = parseValidRate(rate) ?? 0n;
  const party = state.findById(selectedPartyId);
  const commPaise = party?.commissionPerBagPaise ?? 0n;
  const totalAmount = multiplyBags(liveBags, liveRatePaise);
  const totalBrokery = multiplyBags(liveBags, commPaise);

  return (
    <div>
      <PageHeader title="New Entry" onSignOut={signOut} />

      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-3.5">
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">Party</span>
            <PartySelect
              parties={parties}
              selectedPartyId={parties.some((p) => p.id === selectedPartyId) ? selectedPartyId : null}
              onChange={setSelectedPartyId}
              emptyHint={state.isLoading ? "Loading parties..." : "Add a party first"}
            />
          </div>

          {state.storeError !== null && parties.length === 0 && (
            <div className="flex items-center gap-2">
              <p className="flex-1 text-xs text-danger">{state.storeError}</p>
              <TextButton onClick={() => void state.refresh()}>Retry</TextButton>
            </div>
          )}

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
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">
              Price of 1 bag
            </span>
            <TextInput
              inputMode="decimal"
              value={rate}
              disabled={saving}
              onChange={(e) =>
                setRate(filterDecimalInput(e.target.value, { decimalRange: 2, maxIntegerDigits: 9 }))
              }
            />
          </label>
        </div>
      </Card>

      <div className="mt-4">
        <div className="flex gap-3">
          <div className="flex-1">
            <StatBox label="Total amount" value={formatRupees(totalAmount)} />
          </div>
          <div className="flex-1">
            <StatBox label="Total brokery" value={formatRupees(totalBrokery)} highlight />
          </div>
        </div>
        {party !== null && (
          <p className="mt-2 text-xs text-black/55">
            Brokery rate: {formatRupees(party.commissionPerBagPaise)} per bag
          </p>
        )}
      </div>

      <div className="mt-5">
        <FilledButton disabled={saving} onClick={() => void save()}>
          {saving ? "Saving..." : "Save entry"}
        </FilledButton>
      </div>
    </div>
  );
}
