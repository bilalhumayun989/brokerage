"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { verifyEmail } from "@/lib/repositories/auth-repository";
import { mapError } from "@/lib/error-mapper";
import { Card, Spinner } from "@/components/ui";

export default function VerifyEmail() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (!token) {
      setError("This verification link is missing its token. Open the complete link from your email.");
      setLoading(false);
      return;
    }
    void verifyEmail(token)
      .then((result) => setMessage(result.message))
      .catch((reason) => setError(mapError(reason).message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center bg-surface px-5 py-10">
      <Card className="w-full max-w-[420px] p-5">
        {loading ? (
          <div className="grid justify-items-center gap-3 py-5">
            <Spinner />
            <p className="text-sm text-black/65">Verifying your email…</p>
          </div>
        ) : error ? (
          <>
            <h1 className="text-xl font-bold">Email verification failed</h1>
            <p className="mt-3 text-[15px] text-danger">{error}</p>
            <p className="mt-3 text-sm text-black/65">
              Verification links expire after 24 hours. Return to sign up to request a fresh link.
            </p>
            <Link className="mt-4 inline-block font-medium text-primary hover:underline" href="/login">
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold">Email verified</h1>
            <p className="mt-3 text-[15px] text-primary">{message}</p>
            <Link className="mt-4 inline-block font-medium text-primary hover:underline" href="/login">
              Continue to sign in
            </Link>
          </>
        )}
      </Card>
    </main>
  );
}
