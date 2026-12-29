import { redirect } from "next/navigation";
import type { Metadata } from "next";

import { currentUser } from "@/lib/session";
import LandingPage from "@/components/landing-page";

export const metadata: Metadata = {
  description:
    "Brokerage Hisab is a fast, bilingual bag brokery ledger. Track entries, party commissions, recoveries and ledgers from your phone or desktop.",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
};

export default async function RootPage() {
  if (await currentUser()) redirect("/entry");
  return <LandingPage />;
}
