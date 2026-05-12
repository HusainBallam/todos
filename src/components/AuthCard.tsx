"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Mail, Lock, KeyRound, Chrome } from "lucide-react";

type Mode = "signin" | "signup";

export default function AuthCard({ mode }: { mode: Mode }) {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  function describe(e: unknown) {
    return e instanceof Error ? e.message : "Something went wrong.";
  }

  async function emailPassword() {
    setBusy(true); setErr(null); setInfo(null);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) {
          // Only fall back to OTP when password signup is actually disabled on the project.
          if (/logins are disabled|provider .* not enabled|email signups are disabled/i.test(error.message)) {
            return sendOtp();
          }
          throw error;
        }
        router.replace("/");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          if (/logins are disabled|provider .* not enabled/i.test(error.message)) {
            return sendOtp();
          }
          throw error;
        }
        router.replace("/");
      }
    } catch (e) {
      setErr(describe(e));
    } finally {
      setBusy(false);
    }
  }

  async function sendOtp() {
    setBusy(true); setErr(null); setInfo(null);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
      setOtpSent(true);
      setInfo("Check your email — we sent a 6-digit code and a magic link.");
    } catch (e) {
      setErr(describe(e));
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp() {
    setBusy(true); setErr(null);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token: otpCode, type: "email" });
      if (error) throw error;
      router.replace("/");
    } catch (e) {
      setErr(describe(e));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true); setErr(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
    } catch (e) {
      setErr(describe(e));
      setBusy(false);
    }
  }

  async function passkey() {
    // Best-effort native WebAuthn entry point. Supabase passkey support is
    // commonly enabled via WebAuthn challenges; if the project doesn't have it,
    // we surface a friendly message.
    setBusy(true); setErr(null); setInfo(null);
    try {
      // @ts-expect-error - feature-detect optional API
      if (typeof supabase.auth.signInWithWebAuthn === "function") {
        // @ts-expect-error - typed loosely while passkeys are evolving
        const { error } = await supabase.auth.signInWithWebAuthn();
        if (error) throw error;
        router.replace("/");
      } else {
        setInfo("Passkey isn't enabled on this Supabase project yet. Use email or Google.");
      }
    } catch (e) {
      setErr(describe(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full rounded-3xl border border-ink-700 bg-ink-900/80 p-6 shadow-2xl backdrop-blur">
      <h1 className="text-2xl font-semibold tracking-tight">
        {mode === "signin" ? "Welcome back" : "Create your account"}
      </h1>
      <p className="mt-1 text-sm text-white/60">
        {mode === "signin" ? "Sign in to manage your tasks." : "It only takes a second."}
      </p>

      <div className="mt-6 space-y-3">
        <label className="flex items-center gap-2 rounded-xl border border-ink-700 bg-ink-800 px-3 py-2.5 focus-within:border-accent">
          <Mail size={16} className="text-white/50" />
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-transparent text-sm outline-none placeholder:text-white/40"
          />
        </label>

        <label className="flex items-center gap-2 rounded-xl border border-ink-700 bg-ink-800 px-3 py-2.5 focus-within:border-accent">
          <Lock size={16} className="text-white/50" />
          <input
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-transparent text-sm outline-none placeholder:text-white/40"
          />
        </label>

        <button
          onClick={emailPassword}
          disabled={busy || !email || !password}
          className="w-full rounded-xl bg-accent py-2.5 text-sm font-medium text-white transition hover:bg-accent-soft disabled:opacity-50"
        >
          {mode === "signin" ? "Sign in" : "Create account"}
        </button>

        <div className="flex items-center gap-3 py-1 text-xs text-white/40">
          <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
        </div>

        <button
          onClick={google}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-700 bg-ink-800 py-2.5 text-sm font-medium hover:border-white/20 disabled:opacity-50"
        >
          <Chrome size={16} /> Continue with Google
        </button>

        <button
          onClick={passkey}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-700 bg-ink-800 py-2.5 text-sm font-medium hover:border-white/20 disabled:opacity-50"
        >
          <KeyRound size={16} /> Use a passkey
        </button>

        <button
          onClick={otpSent ? verifyOtp : sendOtp}
          disabled={busy || !email || (otpSent && otpCode.length < 6)}
          className="w-full rounded-xl border border-dashed border-white/15 py-2.5 text-sm text-white/80 hover:border-white/30 disabled:opacity-50"
        >
          {otpSent ? "Verify code" : "Email me a one-time code"}
        </button>

        {otpSent && (
          <input
            inputMode="numeric"
            maxLength={6}
            placeholder="6-digit code"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
            className="w-full rounded-xl border border-ink-700 bg-ink-800 px-3 py-2.5 text-center text-lg tracking-[0.5em] outline-none focus:border-accent"
          />
        )}
      </div>

      {err && <p className="mt-4 text-sm text-red-400">{err}</p>}
      {info && <p className="mt-4 text-sm text-emerald-300">{info}</p>}

      <p className="mt-6 text-center text-sm text-white/60">
        {mode === "signin" ? (
          <>New here? <Link href="/auth/signup" className="text-accent-soft underline-offset-2 hover:underline">Create an account</Link></>
        ) : (
          <>Already have an account? <Link href="/auth/login" className="text-accent-soft underline-offset-2 hover:underline">Sign in</Link></>
        )}
      </p>

      <p className="mt-4 text-center text-xs text-white/40">
        Or just <Link href="/" className="underline-offset-2 hover:underline">browse as a guest</Link>.
      </p>
    </div>
  );
}
