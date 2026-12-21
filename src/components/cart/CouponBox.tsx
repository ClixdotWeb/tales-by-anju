"use client";

import { useState } from "react";
import { checkCoupon } from "@/lib/actions";
import { formatPrice } from "@/lib/currency";
import { useShop, useHydrated, useCartLines } from "@/lib/store";

/**
 * Not a <form>: it is rendered inside the checkout form, and nested forms are invalid HTML.
 * The code is checked on the server (the list of codes is never sent to the browser) and checked again at checkout.
 */
export default function CouponBox() {
  const coupon = useShop((s) => s.coupon);
  const setCoupon = useShop((s) => s.setCoupon);
  const hydrated = useHydrated((s) => s.hydrated);
  const { subtotal } = useCartLines();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const active = hydrated ? coupon : null;

  const apply = async () => {
    const c = code.trim().toUpperCase();
    if (!c || busy) return;
    setBusy(true);
    const r = await checkCoupon({ code: c, subtotal });
    setBusy(false);
    if (r.ok) { setCoupon(r.data); setMsg({ ok: true, t: `${r.data.code} applied` }); setCode(""); }
    else setMsg({ ok: false, t: r.error });
  };

  if (active)
    return (
      <div className="rounded-2xl bg-gold/15 px-4 py-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span><strong>{active.code}</strong> applied: {active.label}</span>
          <button type="button" onClick={() => { setCoupon(null); setMsg(null); }} className="font-semibold underline">Remove</button>
        </div>
        {active.minOrder > subtotal && <p className="mt-1 text-xs text-[#7A2E2E]">Needs an order of at least {formatPrice(active.minOrder)}.</p>}
      </div>
    );
  return (
    <div>
      <label htmlFor="coupon" className="label">Coupon code</label>
      <div className="flex gap-2">
        <input
          id="coupon"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void apply(); } }}
          placeholder="Enter a code"
          className="input uppercase"
        />
        <button type="button" onClick={() => void apply()} disabled={busy} className="btn-ink shrink-0">{busy ? "Checking…" : "Apply"}</button>
      </div>
      {msg && <p role="status" className={`mt-2 text-xs ${msg.ok ? "text-[#2F6B3A]" : "text-[#7A2E2E]"}`}>{msg.t}</p>}
    </div>
  );
}
