"use client";

import Link from "next/link";
import Captcha, { captchaOn } from "./Captcha";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUI, useData } from "@/lib/store";
import Image from "next/image";
import { requestPasswordReset } from "@/lib/actions";

function Inner({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const raw = useSearchParams().get("next") || "";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/account"; // only same-site redirects
  const login = useData((s) => s.login);
  const register = useData((s) => s.register);
  const toast = useUI((s) => s.toast);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState("");
  const [totp, setTotp] = useState("");
  const [askTotp, setAskTotp] = useState(false);
  const [tries, setTries] = useState(0);

  /** "Forgot?": with an email typed in, send the reset link right away; otherwise open the page that asks for it. */
  const forgot = async () => {
    if (busy) return;
    // With Turnstile on, the reset request needs its own check: use the page that has it.
    if (captchaOn || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return router.push("/forgot-password");
    setBusy(true);
    const r = await requestPasswordReset({ email });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setError("");
    toast(`If there is an account for ${email}, a password reset link is on its way. Check your inbox.`);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (mode === "register" && name.trim().length < 2) return setError("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Please enter a valid email.");
    if (mode === "register" && password.length < 8) return setError("Password must be at least 8 characters.");
    if (!password) return setError("Please enter your password.");
    if (captchaOn && !captcha) return setError("Please wait for the security check to finish.");
    setBusy(true);
    const err = mode === "login" ? await login(email, password, captcha, askTotp ? totp : undefined) : await register({ name: name.trim(), email, password, captcha });
    setBusy(false);
    setTries((n) => n + 1);
    if (err && /authenticator app/.test(err)) { setAskTotp(true); setTotp(""); }
    if (err) return setError(err);
    toast(mode === "login" ? "Welcome back!" : "Account created. Welcome to Tales by Anju!");
    router.push(next);
    router.refresh();
  };

  return (
    <div className="container flex justify-center py-12 md:py-20">
      <div className="card w-full max-w-md p-8">
        <Link href="/" aria-label="Tales by Anju, home" className="mx-auto block w-fit"><Image src="/logo/tales-by-anju.png" alt="Tales by Anju" width={908} height={388} className="h-16 w-auto" /></Link>
        <h1 className="mt-4 text-center text-3xl font-bold">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="mt-1 text-center text-sm text-muted">{mode === "login" ? "Log in to track orders and save addresses." : "Save addresses, track orders and check out faster."}</p>

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          {mode === "register" && (
            <div><label htmlFor="a-name" className="label">Name</label><input id="a-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="input" /></div>
          )}
          <div><label htmlFor="a-email" className="label">Email</label><input id="a-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" /></div>
          <div>
            <div className="flex justify-between"><label htmlFor="a-pass" className="label">Password</label>{mode === "login" && <button type="button" onClick={forgot} disabled={busy} className="text-xs underline disabled:opacity-60">Forgot?</button>}</div>
            <input id="a-pass" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
          </div>
          {error && <p role="alert" className="text-sm text-[#7A2E2E]">{error}</p>}
          {askTotp && mode === "login" && (
            <div><label htmlFor="a-totp" className="label">Code from your authenticator app</label><input id="a-totp" value={totp} onChange={(e) => setTotp(e.target.value)} inputMode="numeric" autoComplete="one-time-code" autoFocus className="input font-mono" placeholder="123456" /></div>
          )}
          <Captcha action={mode} onToken={setCaptcha} resetKey={tries} />
          <button disabled={busy} className="btn-gold w-full py-3 disabled:opacity-60">{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
        </form>
        <p className="mt-6 text-center text-sm">
          {mode === "login" ? <>New here? <Link href="/register" className="font-semibold underline">Create an account</Link></> : <>Already have an account? <Link href="/login" className="font-semibold underline">Log in</Link></>}
        </p>
      </div>
    </div>
  );
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  return <Suspense><Inner mode={mode} /></Suspense>;
}
