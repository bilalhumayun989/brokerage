"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { updatePassword } from "@/lib/repositories/auth-repository";
import { mapError } from "@/lib/error-mapper";
import { Card, FilledButton, Spinner, TextInput } from "@/components/ui";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setHasSession(location.hash.length > 1);
    setChecking(false);
  }, []);

  async function save() {
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updatePassword(password);
      setNotice("Password updated. Redirecting...");
      router.replace("/login");
    } catch (e) {
      setError(mapError(e).message);
      setSaving(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-surface px-5 py-10">
      <div className="w-full max-w-[420px]">
        {checking ? (
          <div className="grid place-items-center py-10">
            <Spinner />
          </div>
        ) : !hasSession ? (
          <Card className="p-5">
            <h1 className="text-lg font-bold">Open your reset link</h1>
            <p className="mt-3 text-[15px] text-black/70">
              Open the password reset email on this device and tap the link to
              continue setting a new password.
            </p>
          </Card>
        ) : (
          <Card className="p-5">
            <h1 className="text-xl font-bold">Choose a new password</h1>
            <form
              className="mt-4 flex flex-col gap-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!saving) void save();
              }}
            >
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-black/60">
                  New password
                </span>
                <TextInput
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  disabled={saving}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-black/60">
                  Confirm new password
                </span>
                <TextInput
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  disabled={saving}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </label>
              {error !== null && (
                <p className="text-[13px] text-danger">{error}</p>
              )}
              {notice !== null && (
                <p className="text-[13px] text-primary">{notice}</p>
              )}
              <FilledButton type="submit" loading={saving}>
                {saving ? "Saving..." : "Update password"}
              </FilledButton>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
