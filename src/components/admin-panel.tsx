"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArchiveRestore,
  Ban,
  CalendarDays,
  Check,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import {
  archiveAdminUser,
  fetchAdminUsers,
  purgeAdminUser,
  restoreAdminUser,
  reviewUser,
} from "@/lib/repositories/admin-repository";
import { signOut } from "@/lib/repositories/auth-repository";
import { formatShortDate } from "@/lib/date";
import type { AdminUser } from "@/lib/types";
import { userMessage, useToast } from "./app-state";
import { useLanguage } from "./language";
import { ProfileMenu } from "./profile-menu";
import {
  Card,
  ConfirmDialog,
  IconButton,
  SmallFilledButton,
  Spinner,
  TextButton,
} from "./ui";

const FILTERS = ["pending", "approved", "rejected", "all", "archived"] as const;

function StatusBadge({ status }: { status: string }) {
  const { t } = useLanguage();
  const tone =
    status === "approved"
      ? "bg-primary-soft text-primary"
      : status === "rejected"
        ? "bg-[#FCE8E6] text-danger"
        : "bg-[#E8DEF8] text-[#4A4458]";
  return (
    <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>
      {t(status.charAt(0).toUpperCase() + status.slice(1))}
    </span>
  );
}

function InfoBadge({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-xl bg-black/5 px-2.5 py-1.5 text-xs text-black/65">
      {icon}
      {label}
    </span>
  );
}

export function AdminPanel({ email }: { email: string }) {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [filter, setFilter] = useState<string>("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchAdminUsers();
      setUsers(rows);
    } catch (e) {
      setError(userMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function review(user: AdminUser, status: string) {
    setBusy(true);
    try {
      await reviewUser(user.id, status);
      await load();
      showToast(status === "approved" ? "User approved" : "User rejected");
    } catch (e) {
      showToast(userMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function deleteUser(user: AdminUser) {
    setDeleteTarget(null);
    setBusy(true);
    try {
      if (user.archivedAt) await purgeAdminUser(user.id);
      else await archiveAdminUser(user.id);
      await load();
      showToast(user.archivedAt ? "User and all data permanently deleted" : "User moved to archive");
    } catch (e) {
      showToast(userMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function restore(user: AdminUser) {
    setBusy(true);
    try {
      await restoreAdminUser(user.id);
      await load();
      showToast("User restored");
    } catch (e) {
      showToast(userMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const usersIn = (f: string) =>
    users.filter((u) =>
      f === "archived" ? u.archivedAt : !u.archivedAt && (f === "all" || u.status === f),
    );
  const filtered = usersIn(filter);

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-50 flex items-center gap-1 border-b border-black/8 bg-white/95 px-4 py-3 backdrop-blur">
        <h1 className="flex-1 text-lg font-bold">{t("Admin Panel")}</h1>
        <IconButton title={t("Refresh users")} onClick={() => void load()} disabled={loading}>
          <RefreshCw size={20} />
        </IconButton>
        <ProfileMenu email={email} onSignOut={() => void signOut().catch((e) => showToast(userMessage(e)))} />
      </header>

      <div className="mx-auto w-full max-w-[700px] px-5 pb-10 pt-4">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium ${
                filter === f
                  ? "border-primary bg-primary text-white"
                  : "border-black/15 bg-white text-black/70"
              }`}
            >
              {t(f.charAt(0).toUpperCase() + f.slice(1))} ({usersIn(f).length})
            </button>
          ))}
        </div>

        <div className="mt-3">
          {loading && users.length === 0 ? (
            <div className="grid place-items-center py-10">
              <Spinner />
            </div>
          ) : error !== null && users.length === 0 ? (
            <Card className="p-4">
              <p className="text-[15px] text-black/70">{error}</p>
              <TextButton onClick={() => void load()}>{t("Retry")}</TextButton>
            </Card>
          ) : filtered.length === 0 ? (
            <Card className="grid place-items-center p-6 text-black/60">
              {t("No users in this list")}
            </Card>
          ) : (
            <div className="mt-1 flex flex-col gap-3">
              {filtered.map((user) => (
                <Card key={user.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                      {user.role === "admin" ? <ShieldCheck size={20} /> : <User size={20} />}
                    </span>
                    <p className="min-w-0 flex-1 break-all pt-1 text-[15px] font-bold">
                      {user.email === "" ? "(no email)" : user.email}
                    </p>
                    <StatusBadge status={user.status} />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <InfoBadge
                      icon={user.role === "admin" ? <ShieldCheck size={15} /> : <User size={15} />}
                      label={t(user.role === "admin" ? "Admin" : "User")}
                    />
                    <InfoBadge
                      icon={<CalendarDays size={15} />}
                      label={
                        user.createdAt
                          ? `${t("Joined")} ${formatShortDate(new Date(user.createdAt))}`
                          : `${t("Joined")} -`
                      }
                    />
                  </div>

                  {user.role !== "admin" && (
                    <>
                      <div className="my-3 h-px bg-black/8" />
                      {user.archivedAt ? (
                        <div className="flex flex-wrap justify-end gap-2">
                          <TextButton disabled={busy} onClick={() => void restore(user)}>
                            <span className="inline-flex items-center gap-1.5">
                              <ArchiveRestore size={18} /> {t("Restore user")}
                            </span>
                          </TextButton>
                          <TextButton
                            className="text-danger"
                            disabled={busy}
                            onClick={() => setDeleteTarget(user)}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Trash2 size={18} /> {t("Delete permanently")}
                            </span>
                          </TextButton>
                        </div>
                      ) : user.status === "pending" ? (
                        <div className="flex items-center gap-2">
                          <SmallFilledButton
                            className="flex-1"
                            disabled={busy}
                            onClick={() => void review(user, "approved")}
                          >
                            <span className="inline-flex items-center justify-center gap-1.5">
                              <Check size={18} /> {t("Approve")}
                            </span>
                          </SmallFilledButton>
                          <IconButton
                            title={t("Reject user")}
                            disabled={busy}
                            onClick={() => void review(user, "rejected")}
                          >
                            <Ban size={20} />
                          </IconButton>
                          <IconButton
                            title={t("Delete user")}
                            disabled={busy}
                            onClick={() => setDeleteTarget(user)}
                          >
                            <Trash2 size={20} />
                          </IconButton>
                        </div>
                      ) : (
                        <div className="flex justify-end">
                          <TextButton
                            className="text-danger"
                            disabled={busy}
                            onClick={() => setDeleteTarget(user)}
                          >
                            <span className="inline-flex items-center gap-1.5">
                            <Trash2 size={18} /> {t("Delete user")}
                            </span>
                          </TextButton>
                        </div>
                      )}
                    </>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget?.archivedAt ? "Delete user permanently?" : "Move user to archive?"}
        message={
          deleteTarget?.archivedAt
            ? `Permanently delete ${deleteTarget.email} and all their data? This cannot be undone.`
            : `${deleteTarget?.email ?? ""} will be signed out and unable to sign in. Their data is kept and can be restored from the archive.`
        }
        confirmLabel={deleteTarget?.archivedAt ? "Delete permanently" : "Move to archive"}
        confirmClassName="bg-danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void deleteUser(deleteTarget);
        }}
      />
    </div>
  );
}
