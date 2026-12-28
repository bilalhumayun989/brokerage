"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { signOut } from "@/lib/repositories/auth-repository";
import { mapError } from "@/lib/error-mapper";
import { AdminPanel } from "./admin-panel";
import { AppStateProvider } from "./app-state";
import { Shell } from "./shell";
import { Card, OutlineButton, TextButton } from "./ui";
import { LanguageProvider, useLanguage } from "./language";

function AccountAccessPage({
  title,
  message,
  onRetry,
  onSignOut,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="grid min-h-dvh place-items-center bg-surface p-6">
      <Card className="max-w-[460px] p-5">
        <h1 className="text-xl font-bold">{t(title)}</h1>
        <p className="mt-3 text-[15px] text-black/70">{t(message)}</p>
        <div className="mt-4 flex flex-col gap-1">
          <OutlineButton onClick={onRetry}>{t("Check again")}</OutlineButton>
          <TextButton onClick={onSignOut}>{t("Sign out")}</TextButton>
        </div>
      </Card>
    </div>
  );
}

export function AuthGate({ children, email, name, role, status }: {
  children: ReactNode;
  email: string;
  name: string;
  role: string;
  status: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  if (status !== "approved") {
    const rejected = status === "rejected";
    return (
      <LanguageProvider><AccountAccessPage
        title={rejected ? "Account request declined" : "Approval pending"}
        message={error || (rejected
          ? "An administrator rejected this account request. Contact the administrator for help."
          : "Your account was created and is waiting for administrator approval.")}
        onRetry={() => router.refresh()}
        onSignOut={() => void signOut().catch((e) => setError(mapError(e).message))}
      /></LanguageProvider>
    );
  }
  return (
    <AppStateProvider>
      {role === "admin" ? <LanguageProvider><AdminPanel email={email} /></LanguageProvider> : <Shell email={email} name={name}>{children}</Shell>}
    </AppStateProvider>
  );
}
