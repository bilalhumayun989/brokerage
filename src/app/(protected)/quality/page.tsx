"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { userMessage, useAppState, useToast } from "@/components/app-state";
import { PartySelect } from "@/components/party-select";
import { useSignOut } from "@/components/shell";
import { Card, FilledButton, PageHeader, Spinner } from "@/components/ui";

const inputClassTextArea =
  "w-full rounded-xl border border-black/15 bg-white px-3.5 py-3 text-[15px] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60";

export default function QualityPage() {
  const state = useAppState();
  const { showToast } = useToast();
  const signOut = useSignOut();

  const [partyId, setPartyId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function selectParty(id: string | null) {
    setPartyId(id);
    setNote(state.findById(id)?.qualityNote ?? "");
    setError(null);
  }

  async function save() {
    if (partyId === null || saving) return;
    setSaving(true);
    setError(null);
    try {
      await state.saveQualityNote(partyId, note);
      state.bumpEntries();
      showToast("Quality note saved");
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader title="Quality" onSignOut={signOut} />

      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-4">
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">Party</span>
            <PartySelect
              parties={state.parties}
              selectedPartyId={partyId}
              onChange={selectParty}
              label="Party"
            />
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-black/60">
              Quality notes
            </span>
            <textarea
              value={note}
              disabled={partyId === null || saving}
              rows={6}
              maxLength={2000}
              placeholder="Describe this party’s quality"
              onChange={(e) => setNote(e.target.value)}
              className={`${inputClassTextArea} min-h-[120px] resize-y`}
            />
          </label>

          <FilledButton disabled={partyId === null || saving} onClick={() => void save()}>
            <span className="inline-flex items-center justify-center gap-2">
              {saving ? <Spinner size={18} /> : <Save size={18} />}
              {saving ? "Saving..." : "Save quality note"}
            </span>
          </FilledButton>

          {error !== null && <p className="text-[13px] text-danger">{error}</p>}
        </div>
      </Card>
    </div>
  );
}
