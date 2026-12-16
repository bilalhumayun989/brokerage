"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { BarChart3, ClipboardCheck, PenLine, ScrollText, UserPlus } from "lucide-react";
import { signOut } from "@/lib/repositories/auth-repository";
import { userMessage, useToast } from "./app-state";
import { ConfirmDialog } from "./ui";

const NAV_ITEMS = [
  { href: "/parties", label: "Add Party", Icon: UserPlus },
  { href: "/entry", label: "Entry", Icon: PenLine },
  { href: "/history", label: "History", Icon: ScrollText },
  { href: "/summary", label: "Summary", Icon: BarChart3 },
  { href: "/quality", label: "Quality", Icon: ClipboardCheck },
];

const SignOutContext = createContext<() => void>(() => {});

export function useSignOut(): () => void {
  return useContext(SignOutContext);
}

/** Bottom bar on phones, side rail on desktop - the same navigation as the app's Shell. */
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { showToast } = useToast();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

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
              {label}
            </Link>
          ))}
          <div className="mt-auto px-2 pb-2 pt-4 text-xs text-black/40">Brokerage Hisab</div>
        </aside>

        {/* Page content */}
        <main className="flex-1 md:h-dvh md:overflow-y-auto">
          <div className="mx-auto w-full max-w-[600px] px-5 pb-28 pt-5 md:pb-10">{children}</div>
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
                {label}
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
