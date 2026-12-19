"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Banknote, PenLine, ScrollText } from "lucide-react";
import { signOut } from "@/lib/repositories/auth-repository";
import { userMessage, useToast } from "./app-state";
import { ConfirmDialog } from "./ui";
import { LanguageProvider, useLanguage } from "./language";

const NAV_ITEMS = [
  { href: "/entry", label: "Entry", Icon: PenLine },
  { href: "/history", label: "Ledgers", Icon: ScrollText },
  { href: "/recovery", label: "Recovery", Icon: Banknote },
];

const SignOutContext = createContext<() => void>(() => {});

export function useSignOut(): () => void {
  return useContext(SignOutContext);
}

/** Bottom bar on phones, side rail on desktop - the same navigation as the app's Shell. */
function ShellContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { showToast } = useToast();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const { language, t, toggle } = useLanguage();

  async function doSignOut() {
    setConfirmSignOut(false);
    try {
      await signOut();
    } catch (e) {
      showToast(userMessage(e));
    }
  }

  function isActive(href: string): boolean {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const contentWidth = pathname === "/entry" || pathname === "/recovery" || pathname === "/history" ? "max-w-[900px]" : "max-w-[600px]";

  return (
    <SignOutContext.Provider value={() => setConfirmSignOut(true)}>
      <div className="flex min-h-dvh flex-col md:flex-row">
        {/* Desktop side rail */}
        <aside className="hidden w-60 shrink-0 flex-col gap-1 border-r border-black/8 bg-white p-3 md:flex">
          {NAV_ITEMS.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              prefetch
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-medium transition ${
                isActive(href) ? "bg-primary-soft text-primary" : "text-black/70 hover:bg-black/5"
              }`}
            >
              <Icon size={22} strokeWidth={isActive(href) ? 2.4 : 2} />
              {t(label)}
            </Link>
          ))}
          <div className="mt-auto px-2 pb-2 pt-4 text-xs text-black/40">Brokerage Hisab</div>
        </aside>

        {/* Page content */}
        <main className="flex-1 md:h-dvh md:overflow-y-auto">
          <div className={`mx-auto w-full ${contentWidth} px-5 pb-28 pt-3 md:pb-10`}>
            <div className="mb-2 flex justify-end">
              <button type="button" onClick={toggle} className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-sm font-semibold text-primary shadow-sm hover:bg-primary-soft" aria-label={language === "en" ? "Switch to Urdu" : "Switch to English"}>
                {language === "en" ? "اردو" : "English"}
              </button>
            </div>
            {children}
          </div>
        </main>

        {/* Mobile bottom navigation */}
        <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-black/8 bg-white pb-[max(env(safe-area-inset-bottom),4px)] pt-1.5 md:hidden">
          {NAV_ITEMS.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                prefetch
                className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-medium ${
                  active ? "text-primary" : "text-black/55"
                }`}
              >
                <Icon size={22} strokeWidth={active ? 2.4 : 2} />
                {t(label)}
              </Link>
            );
          })}
        </nav>
      </div>

      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out?"
        message="You will need to sign in again to access your parties and entries."
        confirmLabel="Sign out"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => void doSignOut()}
      />
    </SignOutContext.Provider>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return <LanguageProvider><ShellContent>{children}</ShellContent></LanguageProvider>;
}
