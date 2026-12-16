"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleUserRound, LogOut, Shield, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { userMessage, useToast } from "./app-state";

export function ProfileMenu({ onSignOut }: { onSignOut?: () => void }) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function deleteAccount() {
    setBusy(true);
    try {
      await api<void>("deleteAccount");
      window.location.replace("/login");
    } catch (error) {
      setBusy(false);
      setConfirmDelete(false);
      showToast(userMessage(error));
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        title="Profile"
        aria-label="Profile menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-black/60 transition hover:bg-black/5"
      >
        <CircleUserRound size={22} />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close profile menu"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            role="menu"
            aria-label="Profile options"
            className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-xl border border-black/10 bg-white py-1 shadow-lg"
          >
            <Link
              href="/privacy-policy"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 px-4 py-3 text-sm text-black/75 hover:bg-black/5"
            >
              <Shield size={18} /> Privacy Policy
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setConfirmDelete(true);
              }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-danger hover:bg-black/5"
            >
              <Trash2 size={18} /> Delete account
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSignOut?.();
              }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-black/75 hover:bg-black/5"
            >
              <LogOut size={18} /> Sign out
            </button>
          </div>
        </>
      )}

      {confirmDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 md:items-center"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          aria-describedby="delete-account-message"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setConfirmDelete(false);
          }}
        >
          <div className="w-full max-w-md rounded-[18px] bg-white p-5 md:rounded-[14px]">
            <h2 id="delete-account-title" className="text-lg font-bold">Delete account permanently?</h2>
            <p id="delete-account-message" className="mt-3 text-[15px] text-black/70">
              This permanently deletes your account, parties, and entries. You cannot undo this action.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
                className="h-10 rounded-xl px-3 font-medium text-primary hover:bg-primary-soft disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void deleteAccount()}
                className="h-10 rounded-xl bg-danger px-4 font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Deleting…" : "Delete permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
