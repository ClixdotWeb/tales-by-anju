"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useShop, useUI } from "@/lib/store";
import Image from "next/image";

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function Inner({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/account";
  const login = useShop((s) => s.login);
  const register = useShop((s) => s.register);
  const google = useShop((s) => s.loginWithGoogleDemo);
  const toast = useUI((s) => s.toast);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "register" && name.trim().length < 2) return setError("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Please enter a valid email.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    const err = mode === "login" ? login(email, password) : register({ name: name.trim(), email, password });
    if (err) return setError(err);
    toast(mode === "login" ? "Welcome back!" : "Account created. Welcome to Tales by Anju!");
    router.push(next);
  };

  return (
    <div className="container flex justify-center py-12 md:py-20">
      <div className="card w-full max-w-md p-8">
        <Link href="/" aria-label="Tales by Anju, home" className="mx-auto block w-fit"><Image src="/logo/tales-by-anju.png" alt="Tales by Anju" width={908} height={388} className="h-16 w-auto" /></Link>
        <h1 className="mt-4 text-center text-3xl font-bold">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="mt-1 text-center text-sm text-muted">{mode === "login" ? "Log in to track orders and save addresses." : "Save addresses, track orders and check out faster."}</p>

        <button type="button" onClick={() => { google(); toast("Signed in with Google (demo)"); router.push(next); }} className="btn mt-6 w-full border border-ink/15 bg-white hover:bg-page">
          <GoogleG /> Continue with Google
        </button>
        <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-ink/10" /> or <span className="h-px flex-1 bg-ink/10" /></div>

        <form onSubmit={submit} noValidate className="space-y-4">
          {mode === "register" && (
            <div><label htmlFor="a-name" className="label">Name</label><input id="a-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="input" /></div>
          )}
          <div><label htmlFor="a-email" className="label">Email</label><input id="a-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" /></div>
          <div>
            <div className="flex justify-between"><label htmlFor="a-pass" className="label">Password</label>{mode === "login" && <button type="button" onClick={() => toast("Password reset is not set up in this demo.", { tone: "info" })} className="text-xs underline">Forgot?</button>}</div>
            <input id="a-pass" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
          </div>
          {error && <p role="alert" className="text-sm text-[#7A2E2E]">{error}</p>}
          <button className="btn-gold w-full py-3">{mode === "login" ? "Log in" : "Create account"}</button>
        </form>
        <p className="mt-6 text-center text-sm">
          {mode === "login" ? <>New here? <Link href="/register" className="font-semibold underline">Create an account</Link></> : <>Already have an account? <Link href="/login" className="font-semibold underline">Log in</Link></>}
        </p>
        <p className="mt-6 rounded-2xl bg-page p-3 text-center text-xs text-muted">
          Demo auth (stored in this browser only). Admin login: <strong>admin@talesbyanju.example</strong> / <strong>admin123</strong>
        </p>
      </div>
    </div>
  );
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  return <Suspense><Inner mode={mode} /></Suspense>;
}
