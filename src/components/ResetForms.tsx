"use client";

import Link from "next/link";
import Captcha, { captchaOn } from "./Captcha";
import { useState } from "react";
import { useUI } from "@/lib/store";
import { requestPasswordReset, resetPassword } from "@/lib/actions";

const shell = (title: string, intro: string, body: React.ReactNode) => (
  <div className="container flex justify-center py-12 md:py-20">
    <div className="card w-full max-w-md p-8">
      <h1 className="text-center text-3xl font-bold">{title}</h1>
      <p className="mt-1 text-center text-sm text-muted">{intro}</p>
      {body}
    </div>
  </div>
);

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState("");
  const [tries, setTries] = useState(0);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (captchaOn && !captcha) return setError("Please wait for the security check to finish.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Please enter a valid email.");
    setBusy(true);
    const r = await requestPasswordReset({ email, captcha });
    setBusy(false);
    setTries((n) => n + 1);
    if (!r.ok) return setError(r.error);
    setError(""); setSent(true);
  };
  return shell("Forgot your password?", "Enter your email and we'll send you a link to choose a new one.",
    sent ? (
      <p role="status" className="mt-6 rounded-xl bg-gold/15 px-4 py-3 text-sm">If there is an account for <strong>{email}</strong>, a reset link is on its way. It works for one hour.</p>
    ) : (
      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        <div><label htmlFor="fp-email" className="label">Email</label><input id="fp-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" /></div>
        <Captcha action="reset" onToken={setCaptcha} resetKey={tries} />
        {error && <p role="alert" className="text-sm text-[#7A2E2E]">{error}</p>}
        <button disabled={busy} className="btn-gold w-full py-3 disabled:opacity-60">{busy ? "Please wait…" : "Send reset link"}</button>
        <p className="text-center text-sm"><Link href="/login" className="font-semibold underline">Back to log in</Link></p>
      </form>
    ));
}

export function ResetPasswordForm({ token }: { token: string }) {
  const toast = useUI((s) => s.toast);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    const r = await resetPassword({ token, password });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast("Your password has been changed.");
    window.location.assign("/account"); // full reload so the whole site sees the new login
  };
  return shell("Choose a new password", "Use at least 8 characters (12 for the shop admin).",
    <form onSubmit={submit} noValidate className="mt-6 space-y-4">
      <div><label htmlFor="rp-pass" className="label">New password</label><input id="rp-pass" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" /></div>
      {error && <p role="alert" className="text-sm text-[#7A2E2E]">{error} <Link href="/forgot-password" className="underline">Ask for a new link</Link></p>}
      <button disabled={busy} className="btn-gold w-full py-3 disabled:opacity-60">{busy ? "Please wait…" : "Change password"}</button>
    </form>);
}
