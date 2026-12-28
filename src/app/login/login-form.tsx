"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  requestPasswordReset,
  signIn,
  signUp,
} from "@/lib/repositories/auth-repository";
import { mapError } from "@/lib/error-mapper";
import { Card, FilledButton, IconButton, TextInput } from "@/components/ui";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [obscure, setObscure] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  async function submit() {
    const trimmedEmail = email.trim();
    const trimmedName = name.trim();
    if (isSignUp && (trimmedName.length < 2 || trimmedName.length > 100)) {
      setError("Enter your name (2 to 100 characters).");
      return;
    }
    if (trimmedEmail === "" || !trimmedEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      if (isSignUp) {
        await signUp(trimmedName, trimmedEmail, password);
        setPassword("");
        setIsSignUp(false);
        setNotice("Account created. Wait for administrator approval before signing in.");
        return;
      }
      await signIn(trimmedEmail, password);
      window.location.replace("/entry");
    } catch (e) {
      setError(mapError(e).message);
    } finally {
      setLoading(false);
    }
  }

  async function sendPasswordReset() {
    const trimmedEmail = email.trim();
    if (trimmedEmail === "" || !trimmedEmail.includes("@")) {
      setError("Enter your account email first.");
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await requestPasswordReset(trimmedEmail);
      setNotice("If an account exists for this email, password reset instructions have been sent. Check your inbox and spam folder.");
    } catch (e) {
      setError(mapError(e).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-surface px-5 py-10">
      <div className="w-full max-w-[420px]">
        <>
          <h1 className="text-[28px] font-bold leading-tight">
            Brokerage Hisab
          </h1>
          <p className="mt-1 text-[15px] text-black/54">
            {isSignUp
              ? "Create your broker account"
              : "Sign in to manage parties and entries"}
          </p>

          <Card className="mt-5 p-4">
            <form
              className="flex flex-col gap-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!loading) void submit();
              }}
            >
              {isSignUp && <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-black/60">Your name</span>
                <TextInput type="text" autoComplete="name" maxLength={100} value={name} disabled={loading} onChange={(e) => setName(e.target.value)} />
              </label>}
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-black/60">
                  Email
                </span>
                <TextInput
                  type="email"
                  autoComplete="email"
                  value={email}
                  disabled={loading}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-black/60">
                  Password
                </span>
                <div className="relative">
                  <TextInput
                    type={obscure ? "password" : "text"}
                    autoComplete={
                      isSignUp ? "new-password" : "current-password"
                    }
                    value={password}
                    disabled={loading}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <IconButton
                    title={obscure ? "Show password" : "Hide password"}
                    className="absolute right-1 top-1/2 -translate-y-1/2"
                    onClick={() => setObscure((v) => !v)}
                  >
                    {obscure ? <Eye size={20} /> : <EyeOff size={20} />}
                  </IconButton>
                </div>
              </label>

              {error !== null && (
                <p className="text-[13px] text-danger">{error}</p>
              )}
              {notice !== null && (
                <p className="text-[13px] text-primary">{notice}</p>
              )}

              <FilledButton type="submit" loading={loading}>
                {loading
                  ? isSignUp
                    ? "Creating account..."
                    : "Signing in..."
                  : isSignUp
                    ? "Create account"
                    : "Sign in"}
              </FilledButton>
            </form>

            {!isSignUp && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void sendPasswordReset()}
                className="mt-1 h-10 rounded-xl px-3 text-sm font-medium text-primary hover:bg-primary-soft disabled:opacity-50"
              >
                Forgot password?
              </button>
            )}
          </Card>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setIsSignUp((v) => !v);
              setError(null);
              setNotice(null);
            }}
            className="mt-3 h-10 rounded-xl px-3 text-sm font-medium text-primary hover:bg-primary-soft disabled:opacity-50"
          >
            {isSignUp
              ? "Already have an account? Sign in"
              : "Need an account? Create one"}
          </button>
        </>
      </div>
    </div>
  );
}
