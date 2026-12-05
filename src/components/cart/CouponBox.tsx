"use client";

import { useState } from "react";
import { useShop, useHydrated, useData } from "@/lib/store";

/** Not a <form>: it is rendered inside the checkout form, and nested forms are invalid HTML. */
export default function CouponBox() {
  const coupon = useShop((s) => s.coupon);
  const setCoupon = useShop((s) => s.setCoupon);
  const hydrated = useHydrated((s) => s.hydrated);
  const coupons = useData((s) => s.coupons);
  const find = (code: string) => coupons.find((c) => c.code === code && c.active);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const active = hydrated ? coupon : null;

  const apply = () => {
    const c = code.trim().toUpperCase();
    if (!c) return;
    if (find(c)) { setCoupon(c); setMsg({ ok: true, t: `${c} applied` }); setCode(""); }
    else setMsg({ ok: false, t: "That code isn't valid or has expired." });
  };

  if (active)
    return (
      <div className="flex items-center justify-between rounded-2xl bg-gold/15 px-4 py-3 text-sm">
        <span><strong>{active}</strong> applied: {find(active)?.label}</span>
        <button type="button" onClick={() => setCoupon(null)} className="font-semibold underline">Remove</button>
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
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }}
          placeholder="e.g. TALES10"
          className="input uppercase"
        />
        <button type="button" onClick={apply} className="btn-ink shrink-0">Apply</button>
      </div>
      {msg && <p role="status" className={`mt-2 text-xs ${msg.ok ? "text-[#2F6B3A]" : "text-[#7A2E2E]"}`}>{msg.t}</p>}
    </div>
  );
}
