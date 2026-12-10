"use client";

import { useEffect, useState } from "react";
import { useData, useUI } from "@/lib/store";
import { resendVerification } from "@/lib/actions";

/** Asks a new customer to confirm their email, and says whether the link they just opened worked. */
export default function VerifyBanner() {
  const user = useData((s) => s.user);
  const toast = useUI((s) => s.toast);
  const [flag, setFlag] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setFlag(new URLSearchParams(window.location.search).get("verified")); }, []);

  if (flag === "1" && user?.verified) return <p role="status" className="container mt-6 rounded-xl bg-gold/15 px-4 py-3 text-sm font-semibold">Thank you! Your email is confirmed.</p>;
  if (!user || user.verified !== false) return flag === "0" ? <p role="alert" className="container mt-6 rounded-xl bg-[#F6E3E3] px-4 py-3 text-sm text-[#7A2E2E]">That confirmation link has expired or was already used. Log in and ask for a new one.</p> : null;

  return (
    <div role="status" className="container mt-6 flex flex-wrap items-center gap-3 rounded-xl bg-gold/15 px-4 py-3 text-sm">
      <span className="flex-1">Please confirm your email address (<strong>{user.email}</strong>). Your orders will appear here once you have.</span>
      <button
        disabled={busy}
        onClick={async () => { setBusy(true); const r = await resendVerification(); setBusy(false); toast(r.ok ? "We've sent you a new link." : r.error, { tone: r.ok ? "success" : "error" }); }}
        className="btn-ink btn-sm disabled:opacity-60"
      >Send the link again</button>
    </div>
  );
}
