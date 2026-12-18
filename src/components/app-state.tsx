"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as partiesRepo from "@/lib/repositories/parties-repository";
import { mapError } from "@/lib/error-mapper";
import type { Party } from "@/lib/types";

/* ---------------- Toasts ---------------- */

interface ToastContextValue {
  showToast: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue>({ showToast: () => {} });

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

/* ---------------- Parties store + entry revision ---------------- */

interface AppStateValue {
  parties: Party[];
  archivedParties: Party[];
  isLoading: boolean;
  hasLoaded: boolean;
  storeError: string | null;
  entriesRevision: number;
  findById: (id: string | null) => Party | null;
  refresh: () => Promise<void>;
  addParty: (name: string, commissionPerBagPaise: bigint) => Promise<Party>;
  updateParty: (id: string, name: string, commissionPerBagPaise: bigint) => Promise<void>;
  saveQualityNote: (id: string, note: string) => Promise<void>;
  archiveParty: (id: string) => Promise<void>;
  restoreParty: (id: string) => Promise<void>;
  permanentlyDeleteParty: (id: string) => Promise<void>;
  bumpEntries: () => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside AppStateProvider");
  return ctx;
}

function byName(a: Party, b: Party): number {
  return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const [parties, setParties] = useState<Party[]>([]);
  const [archivedParties, setArchivedParties] = useState<Party[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [entriesRevision, setEntriesRevision] = useState(0);

  const bumpEntries = useCallback(() => {
    setEntriesRevision((v) => v + 1);
  }, []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setStoreError(null);
    try {
      const { active, archived } = await partiesRepo.fetchPartyLists();
      setParties(active);
      setArchivedParties(archived);
      setHasLoaded(true);
    } catch (e) {
      setStoreError(userMessage(e));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AppStateValue>(
    () => ({
      parties,
      archivedParties,
      isLoading,
      hasLoaded,
      storeError,
      entriesRevision,
      findById: (id) => (id ? parties.find((p) => p.id === id) ?? null : null),
      refresh,
      addParty: async (name, commissionPerBagPaise) => {
        const created = await partiesRepo.addParty(name, commissionPerBagPaise);
        setParties((prev) => [...prev, created].sort(byName));
        setHasLoaded(true);
        setStoreError(null);
        return created;
      },
      updateParty: async (id, name, commissionPerBagPaise) => {
        const saved = await partiesRepo.updateParty(id, name, commissionPerBagPaise);
        setParties((prev) =>
          prev.map((p) => (p.id === id ? saved : p)).sort(byName),
        );
        setStoreError(null);
      },
      saveQualityNote: async (id, note) => {
        const saved = await partiesRepo.updateQualityNote(id, note);
        setParties((prev) => prev.map((p) => (p.id === id ? saved : p)));
        setStoreError(null);
      },
      archiveParty: async (id) => {
        await partiesRepo.softDeleteParty(id);
        await refresh();
      },
      restoreParty: async (id) => {
        await partiesRepo.restoreParty(id);
        await refresh();
      },
      permanentlyDeleteParty: async (id) => {
        await partiesRepo.permanentlyDeleteParty(id);
        setArchivedParties((prev) => prev.filter((p) => p.id !== id));
      },
      bumpEntries,
    }),
    [
      parties,
      archivedParties,
      isLoading,
      hasLoaded,
      storeError,
      entriesRevision,
      refresh,
      bumpEntries,
    ],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      <AppStateContext.Provider value={value}>
        {children}
        {toast !== null && (
          <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex justify-center px-4 md:bottom-8">
            <div className="max-w-[90vw] rounded-lg bg-[#323232] px-4 py-3 text-sm text-white shadow-lg">
              {toast}
            </div>
          </div>
        )}
      </AppStateContext.Provider>
    </ToastContext.Provider>
  );
}

export function userMessage(error: unknown): string {
  return mapError(error).message;
}
