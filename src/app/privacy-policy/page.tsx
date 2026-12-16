import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Brokerage Hisab handles account and brokerage data.",
  alternates: { canonical: "/privacy-policy" },
  robots: { index: true, follow: true },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-5 py-8 text-black/80">
      <Link href="/entry" className="text-sm font-medium text-primary hover:underline">
        Back to app
      </Link>
      <h1 className="mt-5 text-2xl font-bold text-black/90">Privacy Policy</h1>
      <p className="mt-2 text-sm text-black/55">Last updated: December 16, 2026</p>

      <div className="mt-6 space-y-6 text-[15px] leading-7">
        <section>
          <h2 className="font-bold text-black/90">Information stored</h2>
          <p>
            Brokerage Hisab stores the email address and password hash used for your account, along
            with the party names, bag quantities, rates, commission amounts, and quality notes you
            enter. Passwords are stored as hashes, not as readable text. The app also uses a
            browser session cookie to keep you signed in.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-black/90">How information is used</h2>
          <p>
            Account information is used to sign you in and manage account approval. Brokerage
            records are used to calculate and show your history and summaries. Records are kept in
            the app database and are associated with your account.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-black/90">Sharing and email</h2>
          <p>
            Your records are associated with your account and kept separate from other accounts.
            If password recovery email is enabled, your email address is used to send a password
            reset link. The service does not sell your personal information.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-black/90">Retention and account deletion</h2>
          <p>
            You can permanently delete your account from the profile menu. This deletes the account
            and its associated parties, entries, and sessions from the application database. Deletion
            cannot be undone.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-black/90">Contact</h2>
          <p>
            For privacy questions, contact the person or organization that operates this Brokery
            service using the contact details they provided to you.
          </p>
        </section>
      </div>
    </main>
  );
}
