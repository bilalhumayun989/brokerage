"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createEntry } from "@/lib/repositories/entries-repository";
import { addQuality, fetchQualities } from "@/lib/repositories/qualities-repository";
import { formatRupees, multiplyBags, toInputString } from "@/lib/money";
import { todayKey } from "@/lib/history-filter";
import {
  filterDecimalInput,
  filterDigitsInput,
  parseValidBags,
  parseValidCommission,
  parseValidRate,
  validatePartyName,
} from "@/lib/validators";
import type { Quality } from "@/lib/types";
import { userMessage, useAppState, useToast } from "@/components/app-state";
import { useAccountEmail, useAccountName, useSignOut } from "@/components/shell";
import { Card, FilledButton, inputClass, PageHeader, TextInput } from "@/components/ui";
import { useLanguage } from "@/components/language";

function newUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

export default function EntryPage() {
  const state = useAppState();
  const { showToast } = useToast();
  const signOut = useSignOut();
  const email = useAccountEmail();
  const accountName = useAccountName();
  const { t } = useLanguage();
  const [partyName, setPartyName] = useState("");
  const [selectedPartyId, setSelectedPartyId] = useState<string | null>(null);
  const [bags, setBags] = useState("");
  const [rate, setRate] = useState("");
  const [commission, setCommission] = useState("50");
  const [buyer, setBuyer] = useState("");
  const [entryDate, setEntryDate] = useState(todayKey());
  const [qualityName, setQualityName] = useState("");
  const [remarks, setRemarks] = useState("");
  const [selectedQualityId, setSelectedQualityId] = useState<string | null>(null);
  const [qualities, setQualities] = useState<Quality[]>([]);
  const [loadingQualities, setLoadingQualities] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addingParty, setAddingParty] = useState(false);
  const [addingQuality, setAddingQuality] = useState(false);
  const [partyDropdownOpen, setPartyDropdownOpen] = useState(false);
  const [qualityDropdownOpen, setQualityDropdownOpen] = useState(false);
  const [partyActiveIndex, setPartyActiveIndex] = useState(-1);
  const [qualityActiveIndex, setQualityActiveIndex] = useState(-1);
  const pendingIdRef = useRef<string>(newUuid());
  const dateRef = useRef<HTMLInputElement>(null);
  const partyRef = useRef<HTMLInputElement>(null);
  const buyerRef = useRef<HTMLInputElement>(null);
  const qualityRef = useRef<HTMLInputElement>(null);
  const bagsRef = useRef<HTMLInputElement>(null);
  const rateRef = useRef<HTMLInputElement>(null);
  const commissionRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void fetchQualities()
      .then(setQualities)
      .catch((error) => showToast(userMessage(error)))
      .finally(() => setLoadingQualities(false));
  }, [showToast]);

  const partyMatches = useMemo(() => {
    const query = partyDropdownOpen && selectedPartyId ? "" : partyName.trim().toLowerCase();
    return (query ? state.parties.filter((item) => item.name.toLowerCase().includes(query)) : state.parties).slice(0, 6);
  }, [partyDropdownOpen, partyName, selectedPartyId, state.parties]);
  const qualityMatches = useMemo(() => {
    const query = qualityDropdownOpen && selectedQualityId ? "" : qualityName.trim().toLowerCase();
    return (query ? qualities.filter((item) => item.name.toLowerCase().includes(query)) : qualities).slice(0, 6);
  }, [qualityDropdownOpen, qualityName, qualities, selectedQualityId]);

  const party = state.findById(selectedPartyId);
  const commissionPaise = parseValidCommission(commission) ?? 0n;
  const liveBags = parseValidBags(bags) ?? 0;
  const liveRatePaise = parseValidRate(rate) ?? 0n;
  const totalBrokery = multiplyBags(liveBags, commissionPaise);
  const exactPartyExists = state.parties.some((item) => item.name.toLowerCase() === partyName.trim().toLowerCase());
  const exactQualityExists = qualities.some((item) => item.name.toLowerCase() === qualityName.trim().toLowerCase());

  function selectParty(id: string) {
    const selected = state.parties.find((item) => item.id === id);
    if (!selected) return;
    setSelectedPartyId(selected.id);
    setPartyName(selected.name);
    setCommission(toInputString(selected.commissionPerBagPaise));
    setPartyDropdownOpen(false);
    buyerRef.current?.focus();
  }

  function selectQuality(item: Quality) {
    setQualityName(item.name);
    setSelectedQualityId(item.id);
    setQualityDropdownOpen(false);
    bagsRef.current?.focus();
  }

  function advanceOnEnter(event: React.KeyboardEvent<HTMLInputElement>, next: () => void) {
    if (event.key === "Enter") { event.preventDefault(); next(); }
  }

  function handleDropdownKeys<T>(
    event: React.KeyboardEvent<HTMLInputElement>,
    items: T[],
    activeIndex: number,
    setActiveIndex: (index: number) => void,
    select: (item: T) => void,
    add: () => void,
    hasNewValue: boolean,
  ) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const optionCount = items.length + (hasNewValue ? 1 : 0);
      if (!optionCount) return;
      setActiveIndex((activeIndex + direction + optionCount) % optionCount);
      return;
    }
    if (event.key === "Escape") {
      setPartyDropdownOpen(false);
      setQualityDropdownOpen(false);
      return;
    }
    if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      if (activeIndex < items.length) select(items[activeIndex]);
      else add();
    }
  }

  async function createParty() {
    const nameError = validatePartyName(partyName);
    const commissionValue = parseValidCommission(commission);
    if (nameError) return showToast(nameError);
    if (commissionValue === null) return showToast("Enter a valid brokerage per bag.");
    setAddingParty(true);
    try {
      const created = await state.addParty(partyName.trim(), commissionValue);
      setSelectedPartyId(created.id);
      setPartyName(created.name);
      setCommission(toInputString(created.commissionPerBagPaise));
      setPartyDropdownOpen(false);
      buyerRef.current?.focus();
      showToast("Party added");
    } catch (error) {
      showToast(userMessage(error));
    } finally {
      setAddingParty(false);
    }
  }

  async function createQuality() {
    const name = qualityName.trim();
    if (!name) return showToast("Enter a quality name.");
    if (name.length > 80) return showToast("Quality name must be at most 80 characters.");
    setAddingQuality(true);
    try {
      const created = await addQuality(name);
      setQualities((current) => [...current.filter((item) => item.id !== created.id), created].sort((a, b) => a.name.localeCompare(b.name)));
      setQualityName(created.name);
      setSelectedQualityId(created.id);
      setQualityDropdownOpen(false);
      bagsRef.current?.focus();
      showToast("Quality added");
    } catch (error) {
      showToast(userMessage(error));
    } finally {
      setAddingQuality(false);
    }
  }

  async function save() {
    if (saving) return;
    const bagsValue = parseValidBags(bags);
    const ratePaise = parseValidRate(rate);
    if (!party || party.name.toLowerCase() !== partyName.trim().toLowerCase()) return showToast("Select an existing party or add this party first.");
    if (!qualityName.trim() || !selectedQualityId) return showToast("Choose or add a quality first.");
    if (bagsValue === null) return showToast("Enter valid number of bags (1 to 1,000,000).");
    if (ratePaise === null) return showToast("Enter a valid price per bag.");
    if (commissionPaise <= 0n) return showToast("Enter a valid brokerage per bag.");
    if (!entryDate) return showToast("Choose the entry date.");
    setSaving(true);
    try {
      await createEntry(pendingIdRef.current, party.id, bagsValue, ratePaise, {
        commissionPaise,
        buyer: buyer.trim(),
        qualityId: selectedQualityId,
        createdAt: new Date(`${entryDate}T12:00:00`).toISOString(),
        remarks: remarks.trim(),
      });
      pendingIdRef.current = newUuid();
      setBags("");
      setRate("");
      setBuyer("");
      setRemarks("");
      setQualityName("");
      setSelectedQualityId(null);
      setEntryDate(todayKey());
      state.bumpEntries();
      showToast("Entry saved");
    } catch (error) {
      showToast(userMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader title="New Entry" onSignOut={signOut} email={email} name={accountName} />
      <Card className="mt-4 p-4 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="flex items-center justify-between gap-3 lg:col-span-2">
            <span className="text-sm font-semibold text-black/75">{t("Sale details")}</span>
            <label className="flex items-center gap-2 text-sm font-semibold text-black/75">
              {t("Date")}
              <TextInput ref={dateRef} type="date" value={entryDate} disabled={saving} className="max-w-[160px] !py-2 text-sm" onChange={(event) => setEntryDate(event.target.value)} onKeyDown={(event) => advanceOnEnter(event, () => partyRef.current?.focus())} />
            </label>
          </div>

          <div className="relative lg:col-span-2">
            <label htmlFor="party-name" className="mb-1.5 block text-sm font-bold text-black/80">{t("Party")}</label>
            <TextInput
              ref={partyRef}
              id="party-name"
              value={partyName}
              disabled={saving}
              autoComplete="off"
              placeholder={t("Type or choose a party")}
              className="!py-2.5 text-sm"
              onFocus={() => setPartyDropdownOpen(true)}
              onBlur={() => window.setTimeout(() => setPartyDropdownOpen(false), 0)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Escape" || (event.key === "Enter" && partyActiveIndex >= 0)) {
                  handleDropdownKeys(event, partyMatches, partyActiveIndex, setPartyActiveIndex, (item) => selectParty(item.id), () => void createParty(), Boolean(partyName.trim() && !exactPartyExists));
                } else if (event.key === "Enter") {
                  advanceOnEnter(event, () => { if (partyName.trim() && !exactPartyExists) void createParty(); else if (selectedPartyId) buyerRef.current?.focus(); });
                }
              }}
              onChange={(event) => {
                const value = event.target.value;
                const exact = state.parties.find((item) => item.name.toLowerCase() === value.trim().toLowerCase());
                setPartyName(value);
                setSelectedPartyId(exact?.id ?? null);
                if (exact) setCommission(toInputString(exact.commissionPerBagPaise));
                setPartyDropdownOpen(true);
                setPartyActiveIndex(-1);
              }}
            />
            {partyDropdownOpen && (
              <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-black/10 bg-white shadow-lg">
                {partyMatches.map((item, index) => (
                  <button key={item.id} type="button" tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setPartyActiveIndex(index)} onClick={() => selectParty(item.id)} className={`block w-full px-3 py-2 text-left text-sm ${partyActiveIndex === index ? "bg-primary-soft" : "hover:bg-primary-soft"}`}>
                    {item.name} <span className="text-black/45">· {formatRupees(item.commissionPerBagPaise)}/bag</span>
                  </button>
                ))}
                {partyMatches.length === 0 && partyName.trim() && <p className="px-3 py-2 text-xs text-black/50">{t("No parties found")}</p>}
                {partyName.trim() && !exactPartyExists && <div className="border-t border-black/8 p-2"><button type="button" tabIndex={-1} disabled={addingParty || saving} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setPartyActiveIndex(partyMatches.length)} onClick={() => void createParty()} className={`w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-primary disabled:opacity-50 ${partyActiveIndex === partyMatches.length ? "bg-primary/15" : "bg-primary-soft"}`}>{addingParty ? "Adding party…" : `+ Add “${partyName.trim()}”`}</button></div>}
              </div>
            )}
            {state.storeError && <p className="mt-1 text-xs text-danger">{state.storeError}</p>}
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-bold text-black/80">{t("Buyer")}</span>
            <TextInput ref={buyerRef} value={buyer} maxLength={100} disabled={saving} placeholder={t("Buyer name")} className="!py-2.5 text-sm" onChange={(event) => setBuyer(event.target.value)} onKeyDown={(event) => advanceOnEnter(event, () => { qualityRef.current?.focus(); setQualityDropdownOpen(true); })} />
          </label>
          <div className="relative">
              <label htmlFor="quality-name" className="mb-1.5 block text-sm font-bold text-black/80">{t("Quality")} <span className="text-danger">*</span></label>
              <TextInput
                ref={qualityRef}
                id="quality-name"
                value={qualityName}
                disabled={saving || loadingQualities}
                autoComplete="off"
                placeholder={loadingQualities ? t("Loading…") : t("Type or choose a quality")}
                className="!py-2.5 text-sm"
                onFocus={() => setQualityDropdownOpen(true)}
                onBlur={() => window.setTimeout(() => setQualityDropdownOpen(false), 0)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Escape" || (event.key === "Enter" && qualityActiveIndex >= 0)) {
                    handleDropdownKeys(event, qualityMatches, qualityActiveIndex, setQualityActiveIndex, selectQuality, () => void createQuality(), Boolean(qualityName.trim() && !exactQualityExists));
                  } else if (event.key === "Enter") {
                    advanceOnEnter(event, () => { if (qualityName.trim() && !exactQualityExists) void createQuality(); else if (selectedQualityId) bagsRef.current?.focus(); else showToast("Choose or add a quality first."); });
                  }
                }}
                onChange={(event) => {
                  const value = event.target.value;
                  const exact = qualities.find((item) => item.name.toLowerCase() === value.trim().toLowerCase());
                  setQualityName(value);
                  setSelectedQualityId(exact?.id ?? null);
                  setQualityDropdownOpen(true);
                  setQualityActiveIndex(-1);
                }}
              />
              {qualityDropdownOpen && (
                <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-black/10 bg-white shadow-lg">
                  {qualityMatches.map((item, index) => (
                    <button key={item.id} type="button" tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setQualityActiveIndex(index)} onClick={() => selectQuality(item)} className={`block w-full px-3 py-2 text-left text-sm ${qualityActiveIndex === index ? "bg-primary-soft" : "hover:bg-primary-soft"}`}>
                      {item.name}
                    </button>
                  ))}
                  {qualityMatches.length === 0 && qualityName.trim() && <p className="px-3 py-2 text-xs text-black/50">{t("No qualities found")}</p>}
                  {qualityName.trim() && !exactQualityExists && <div className="border-t border-black/8 p-2"><button type="button" tabIndex={-1} disabled={addingQuality || saving} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setQualityActiveIndex(qualityMatches.length)} onClick={() => void createQuality()} className={`w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-primary disabled:opacity-50 ${qualityActiveIndex === qualityMatches.length ? "bg-primary/15" : "bg-primary-soft"}`}>{addingQuality ? "Adding quality…" : `+ Add “${qualityName.trim()}”`}</button></div>}
                </div>
              )}
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-2 lg:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-black/80">{t("Bags")}</span>
              <TextInput ref={bagsRef} inputMode="numeric" value={bags} disabled={saving} placeholder="0" className="!py-2.5 text-sm" onChange={(event) => setBags(filterDigitsInput(event.target.value, 7))} onKeyDown={(event) => advanceOnEnter(event, () => rateRef.current?.focus())} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-black/80">{t("Price / bag")}</span>
              <TextInput ref={rateRef} inputMode="decimal" value={rate} disabled={saving} placeholder="0.00" className="!py-2.5 text-sm" onChange={(event) => setRate(filterDecimalInput(event.target.value, { decimalRange: 2, maxIntegerDigits: 9 }))} onKeyDown={(event) => advanceOnEnter(event, () => commissionRef.current?.focus())} />
            </label>
            <label className="col-span-2 block lg:col-span-1">
              <span className="mb-1.5 block text-sm font-bold text-black/80">{t("Brokerage / bag")}</span>
              <TextInput ref={commissionRef} inputMode="decimal" value={commission} disabled={saving} className="!py-2.5 text-sm" onChange={(event) => setCommission(filterDecimalInput(event.target.value, { decimalRange: 2, maxIntegerDigits: 7 }))} onKeyDown={(event) => advanceOnEnter(event, () => void save())} />
              <span className="mt-1 block text-[11px] text-black/45">{t("Default Rs 50")}</span>
            </label>
          </div>
          <label className="block lg:col-span-2">
            <span className="mb-1.5 block text-sm font-bold text-black/80">{t("Remarks / note")}</span>
            <textarea value={remarks} disabled={saving} maxLength={500} rows={2} placeholder={t("Add a note for this entry (optional)")} className="w-full resize-y rounded-xl border border-black/15 bg-white px-3.5 py-3 text-sm text-black/87 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60" onChange={(event) => setRemarks(event.target.value)} />
          </label>
        </div>
      </Card>

      <Card className="mt-3 p-3">
        <div>
          <span className="block text-xs text-black/55">{t("Total brokery")}</span>
          <strong className="mt-0.5 block text-base text-primary">{formatRupees(totalBrokery)}</strong>
        </div>
      </Card>
      <div className="mt-3">
        <FilledButton className="h-12" disabled={saving || addingParty} onClick={() => void save()}>
          {saving ? t("Saving…") : t("Save entry")}
        </FilledButton>
      </div>
    </div>
  );
}
