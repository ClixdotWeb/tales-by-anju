"use client";

import { useState } from "react";
import { confirmTwoFactorSetup, disableTwoFactor, startTwoFactorSetup } from "@/lib/actions";

/** Set up (or turn off) two-factor sign-in with an authenticator app (Google Authenticator, 1Password, Authy…). */
export default function TwoFactor({ enabled, required, onDone }: { enabled: boolean; required: boolean; onDone?: () => void }) {
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [on, setOn] = useState(enabled);
  const run = async (p: Promise<{ ok: boolean; error?: string }>, okText: string) => {
    const r = await p;
    if (!r.ok) return setMsg({ ok: false, t: r.error ?? "Something went wrong." });
    setMsg({ ok: true, t: okText });
    return true;
  };
  return (
    <section className="rounded-2xl border border-ink/10 p-5" aria-labelledby="tfa-h">
      <h3 id="tfa-h" className="text-lg font-semibold">Two-factor sign-in</h3>
      <p className="mt-1 text-sm text-muted">
        {on ? "On: signing in needs your password and a code from your authenticator app." : "Off. Turn it on so a stolen password alone can't open the dashboard."}
        {required && " Required on this shop."}
      </p>
      {!on && !setup && (
        <button type="button" className="btn-gold btn-sm mt-3" onClick={async () => { const r = await startTwoFactorSetup(); if (r.ok) { setSetup(r.data); setMsg(null); } else setMsg({ ok: false, t: r.error }); }}>Set up two-factor sign-in</button>
      )}
      {!on && setup && (
        <div className="mt-3 space-y-3 text-sm">
          <p>1. In your authenticator app, add an account with this key (or tap the link on your phone):</p>
          <p className="break-all rounded-lg bg-page px-3 py-2 font-mono text-base tracking-wider">{setup.secret.replace(/(.{4})/g, "$1 ").trim()}</p>
          <a href={setup.uri} className="font-semibold underline">Open in authenticator app</a>
          <p>2. Type the 6-digit code it shows:</p>
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run(confirmTwoFactorSetup(code), "Two-factor sign-in is on.")) { setOn(true); setSetup(null); setCode(""); onDone?.(); } }}>
            <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="input w-32 font-mono" aria-label="Code from your authenticator app" />
            <button className="btn-gold btn-sm">Turn on</button>
          </form>
        </div>
      )}
      {on && !required && (
        <form className="mt-3 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run(disableTwoFactor(code), "Two-factor sign-in is off.")) { setOn(false); setCode(""); } }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" placeholder="Current code" className="input w-36 font-mono" aria-label="Current code to turn it off" />
          <button className="btn-ghost btn-sm ring-1 ring-ink/10">Turn off</button>
        </form>
      )}
      {msg && <p role="status" className={`mt-2 text-sm ${msg.ok ? "text-[#2F6B3A]" : "text-[#7A2E2E]"}`}>{msg.t}</p>}
    </section>
  );
}
