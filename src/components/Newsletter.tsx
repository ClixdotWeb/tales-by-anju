"use client";

import { useState } from "react";
import clsx from "clsx";
import { useUI } from "@/lib/store";
import { subscribeNewsletter } from "@/lib/actions";

export default function NewsletterForm({ dark, className }: { dark?: boolean; className?: string }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [trap, setTrap] = useState(""); // hidden field: only bots fill it in
  const toast = useUI((s) => s.toast);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Please enter a valid email address.");
    setBusy(true);
    const r = await subscribeNewsletter({ email, source: dark ? "footer" : "home", website: trap });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setError("");
    setDone(true);
    setEmail("");
    toast("Thanks for subscribing! Watch your inbox for new arrivals.");
  };

  return (
    <form onSubmit={submit} noValidate className={clsx("relative w-full overflow-hidden", className)}>
      <div className={clsx("flex flex-col gap-2", !dark && "sm:flex-row")}>
        <label htmlFor={dark ? "nl-footer" : "nl-main"} className="sr-only">Email address</label>
        <input
          id={dark ? "nl-footer" : "nl-main"}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          aria-invalid={!!error}
          aria-describedby={error ? "nl-err" : undefined}
          className={clsx("input flex-1", dark && "border-cream/20 bg-white/10 text-cream placeholder:text-cream/60")}
        />
        <input type="text" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
        <button disabled={busy} className={clsx("shrink-0 disabled:opacity-60", dark ? "btn-gold" : "btn-ink")}>{busy ? "Please wait…" : "Subscribe"}</button>
      </div>
      {error && <p id="nl-err" className={clsx("mt-2 text-xs", dark ? "text-gold-light" : "text-[#7A2E2E]")}>{error}</p>}
      {done && !error && <p className={clsx("mt-2 text-xs", dark ? "text-cream/70" : "text-muted")}>You&apos;re on the list. 📚</p>}
    </form>
  );
}
