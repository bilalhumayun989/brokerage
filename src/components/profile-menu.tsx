"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleUserRound, LogOut, Shield, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { userMessage, useToast } from "./app-state";
import { useLanguage } from "./language";

export function ProfileMenu({ onSignOut, email, name, sidebar = false }: { onSignOut?: () => void; email: string; name?: string; sidebar?: boolean }) {
  const { showToast } = useToast();
  const { t, language } = useLanguage();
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
        title={t("Profile")}
        aria-label={t("Profile menu")}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={sidebar ? "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-black/5" : "grid h-10 w-10 shrink-0 place-items-center rounded-full text-black/60 transition hover:bg-black/5"}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><CircleUserRound size={22} /></span>
        {sidebar && <span className="min-w-0 flex-1"><span className="block text-xs text-black/50">{t("Account")}</span><span className="block truncate text-sm font-semibold text-black/80">{name || email}</span></span>}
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
            className={sidebar
              ? `absolute bottom-0 ${language === "ur" ? "right-[calc(100%+0.75rem)]" : "left-[calc(100%+0.75rem)]"} z-50 w-[min(20rem,calc(100vw-17rem))] min-w-0 overflow-hidden rounded-xl border border-black/10 bg-white py-1 shadow-lg`
              : "absolute right-0 top-12 z-50 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-black/10 bg-white py-1 shadow-lg"}
          >
            <div className="mb-1 flex items-center gap-3 border-b border-black/8 px-4 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                <CircleUserRound size={22} />
              </span>
              <div className="min-w-0">
                <div className="text-xs text-black/50">{t("Signed in as")}</div>
                <div className="truncate text-sm font-semibold text-black/80" title={name || email}>{name || email}</div>
              </div>
            </div>
            <Link
              href="/privacy-policy"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 px-4 py-3 text-sm text-black/75 hover:bg-black/5"
            >
              <Shield size={18} /> {t("Privacy Policy")}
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
              <Trash2 size={18} /> {t("Delete account")}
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
              <LogOut size={18} /> {t("Sign out")}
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
            <h2 id="delete-account-title" className="text-lg font-bold">{t("Delete account permanently?")}</h2>
            <p id="delete-account-message" className="mt-3 text-[15px] text-black/70">
              {t("This permanently deletes your account, parties, and entries. You cannot undo this action.")}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
                className="h-10 rounded-xl px-3 font-medium text-primary hover:bg-primary-soft disabled:opacity-50"
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void deleteAccount()}
                className="h-10 rounded-xl bg-danger px-4 font-semibold text-white disabled:opacity-50"
              >
                {busy ? t("Deleting…") : t("Delete permanently")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
