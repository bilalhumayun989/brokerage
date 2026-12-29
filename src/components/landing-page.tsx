import Image from "next/image";
import Link from "next/link";
import type { ComponentType } from "react";
import {
  Banknote,
  Download,
  Languages,
  Menu,
  PenLine,
  ScrollText,
  Users,
  WifiOff,
} from "lucide-react";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#preview", label: "Preview" },
  { href: "/privacy-policy", label: "Privacy" },
];

type Feature = {
  Icon: ComponentType<{ size?: number; className?: string }>;
  badge: string;
  title: string;
  description: string;
};

const FEATURES: Feature[] = [
  {
    Icon: PenLine,
    badge: "bg-gradient-to-br from-primary to-[#123b35]",
    title: "Entry",
    description: "Record bag entries with party, rate, bags, commission and buyer in seconds.",
  },
  {
    Icon: Users,
    badge: "bg-gradient-to-br from-indigo-500 to-indigo-700",
    title: "Parties",
    description: "Keep every party's commission rate on file. Archive old parties, restore anytime.",
  },
  {
    Icon: ScrollText,
    badge: "bg-gradient-to-br from-amber-500 to-amber-700",
    title: "Ledgers",
    description: "Search and filter the full entry history by party, buyer, quality or date range.",
  },
  {
    Icon: Banknote,
    badge: "bg-gradient-to-br from-rose-500 to-rose-700",
    title: "Recovery",
    description: "Track payments received against each party's outstanding balance, with discounts.",
  },
  {
    Icon: Download,
    badge: "bg-gradient-to-br from-violet-500 to-violet-700",
    title: "Export & share",
    description: "Export a filtered ledger to CSV or a printable PDF and share it in one tap.",
  },
  {
    Icon: Languages,
    badge: "bg-gradient-to-br from-teal-500 to-teal-700",
    title: "English & Urdu",
    description: "Switch the whole app between English and Urdu instantly, from any page.",
  },
];

export default function LandingPage() {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0c1917]/95 backdrop-blur supports-[backdrop-filter]:bg-[#0c1917]/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <Image
              src="/icon-192.png"
              alt="Brokerage Hisab"
              width={36}
              height={36}
              className="rounded-xl"
              priority
            />
            <span className="truncate text-[17px] font-bold text-white">Brokerage Hisab</span>
          </Link>

          <nav className="ml-6 hidden flex-1 items-center gap-6 md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-white/70 transition hover:text-white"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-2 md:flex">
            <Link
              href="/login"
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-white/80 transition hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/login"
              className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#0c1917] shadow-sm transition hover:-translate-y-0.5 hover:bg-white/90 hover:shadow-md"
            >
              Get Started
            </Link>
          </div>

          <details className="group relative ml-auto md:hidden">
            <summary className="grid h-10 w-10 list-none place-items-center rounded-full text-white/80 transition hover:bg-white/10 [&::-webkit-details-marker]:hidden">
              <Menu size={22} />
            </summary>
            <div className="absolute right-0 top-12 w-56 rounded-2xl border border-white/10 bg-[#102321] p-2 shadow-xl">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="block rounded-xl px-3 py-2.5 text-sm font-medium text-white/80 hover:bg-white/10"
                >
                  {link.label}
                </a>
              ))}
              <div className="my-1 h-px bg-white/10" />
              <Link href="/login" className="block rounded-xl px-3 py-2.5 text-sm font-medium text-white/80 hover:bg-white/10">
                Sign in
              </Link>
              <Link href="/login" className="mt-1 block rounded-xl bg-white px-3 py-2.5 text-center text-sm font-semibold text-[#0c1917]">
                Get Started
              </Link>
            </div>
          </details>
        </div>
      </header>

      <section className="relative overflow-hidden bg-[#0c1917] px-5 pb-16 pt-14 sm:pb-20 sm:pt-20">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-[-140px] h-[360px] w-[640px] -translate-x-1/2 rounded-full bg-primary/30 blur-3xl" />
          <div className="absolute bottom-[-120px] right-[-60px] h-[260px] w-[260px] rounded-full bg-amber-500/10 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-semibold text-white/70">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            For bag brokers &amp; commission agents
          </span>
          <h1 className="mt-6 text-[34px] font-extrabold leading-tight text-white sm:text-5xl">
            Your ledger,
            <br className="hidden sm:block" /> finally <span className="text-amber-300">digital.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-[15px] leading-7 text-white/65 sm:text-base">
            Brokerage Hisab is a fast, bilingual ledger for bag brokers. Record entries, track
            party commissions, and settle recoveries from your phone or desktop — no spreadsheet
            required.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/login"
              className="w-full rounded-xl bg-white px-6 py-3.5 text-center text-[15px] font-semibold text-[#0c1917] shadow-lg shadow-black/30 transition hover:-translate-y-0.5 hover:bg-white/90 sm:w-auto"
            >
              Get Started
            </Link>
            <a
              href="#features"
              className="w-full rounded-xl border border-white/20 px-6 py-3.5 text-center text-[15px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/10 sm:w-auto"
            >
              See what it does
            </a>
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-16 bg-surface px-5 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">What&apos;s inside</p>
            <h2 className="mt-2 text-[26px] font-extrabold text-black/87 sm:text-[32px]">
              Everything your ledger needs
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-black/55">
              The same bag brokery workflow your register already uses on paper — now instant,
              accurate, and available on every device.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ Icon, badge, title, description }) => (
              <div
                key={title}
                className="rounded-2xl border border-black/8 bg-white p-5 transition-all duration-200 hover:-translate-y-1 hover:border-black/10 hover:shadow-[0_16px_32px_-16px_rgba(0,0,0,0.2)]"
              >
                <div className={`grid h-11 w-11 place-items-center rounded-2xl shadow-sm ${badge}`}>
                  <Icon size={20} className="text-white" />
                </div>
                <h3 className="mt-4 text-[17px] font-bold text-black/87">{title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-black/55">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="preview" className="scroll-mt-16 bg-white px-5 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Preview</p>
            <h2 className="mt-2 text-[26px] font-extrabold text-black/87 sm:text-[32px]">
              See it in action
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-black/55">
              A clean, simple interface built for quick entry on site or in the office.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <PreviewCard
              title="Entry"
              rows={["Party · Buyer", "Bags · Price / bag"]}
              result="Total amount: Rs 1,24,000"
            />
            <PreviewCard
              title="Recovery"
              rows={["Outstanding balance", "Amount recovered · Date"]}
              result="Remaining balance: Rs 18,400"
            />
            <PreviewCard
              title="Ledgers"
              rows={["Date range · Party filter", "Search buyer or quality"]}
              result="42 entries · Rs 3,86,200"
            />
          </div>
        </div>
      </section>

      <section className="bg-surface px-5 py-16 sm:py-20">
        <div className="relative mx-auto max-w-4xl overflow-hidden rounded-3xl bg-[#0c1917] px-6 py-14 text-center shadow-xl sm:px-14">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute left-1/2 top-1/2 h-[280px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/25 blur-3xl" />
          </div>
          <div className="relative">
            <h2 className="text-[26px] font-extrabold text-white sm:text-[32px]">Try it now</h2>
            <p className="mx-auto mt-3 max-w-md text-[15px] leading-7 text-white/65">
              No setup required — sign in and start recording today's entries.
            </p>
            <Link
              href="/login"
              className="mt-7 inline-flex rounded-xl bg-white px-7 py-3.5 text-[15px] font-semibold text-[#0c1917] shadow-lg shadow-black/30 transition hover:-translate-y-0.5 hover:bg-white/90"
            >
              Get Started
            </Link>
          </div>
        </div>
      </section>

      <footer className="bg-[#0c1917] px-5 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Image src="/icon-192.png" alt="Brokerage Hisab" width={28} height={28} className="rounded-lg" />
            <div>
              <p className="text-sm font-bold text-white">Brokerage Hisab</p>
              <p className="flex items-center gap-1.5 text-xs text-white/50">
                <WifiOff size={12} /> Works offline once installed
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <a href="#features" className="text-white/60 hover:text-white">
              Features
            </a>
            <Link href="/privacy-policy" className="text-white/60 hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/login" className="text-white/60 hover:text-white">
              Sign in
            </Link>
          </div>
          <p className="text-xs text-white/40">&copy; {year} Brokerage Hisab</p>
        </div>
      </footer>
    </div>
  );
}

function PreviewCard({ title, rows, result }: { title: string; rows: [string, string]; result: string }) {
  return (
    <div className="rounded-3xl border-[6px] border-[#0c1917] bg-[#0c1917] p-2 shadow-lg transition-transform duration-200 hover:-translate-y-1 hover:shadow-xl">
      <div className="rounded-2xl bg-white p-5">
        <h3 className="text-[15px] font-bold text-black/87">{title}</h3>
        <div className="mt-3 flex flex-col gap-2">
          {rows.map((row) => (
            <div key={row} className="rounded-xl bg-black/[0.04] px-3.5 py-2.5 text-[13px] text-black/45">
              {row}
            </div>
          ))}
        </div>
        <div className="mt-2 rounded-xl bg-[#0c1917] px-3.5 py-2.5 text-[13px] font-semibold text-amber-300">
          {result}
        </div>
      </div>
    </div>
  );
}
