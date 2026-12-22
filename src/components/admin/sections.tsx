"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  DEFAULT_CONTENT, DEFAULT_SHIPPING, useCatalog, useCategories, useShop, useUI,
  PREBOOK_STATUSES, type Coupon, type EnquiryStatus, type PreBookStatus, type PreBookType, type ReturnStatus, type ShippingRates, useData,
} from "@/lib/store";
import { getBookById } from "@/lib/books";
import { MIN_ADMIN_PASSWORD } from "@/lib/passwordRules";
import TwoFactor from "./TwoFactor";
import { RETURN_TRANSITIONS, opsMetrics, ORDER_EXCEPTIONS, ORDER_FLOW, SHIP_SCOPES, SHIPPING_ZONES, ZONE_NAMES, normalizeShipping, type ZoneId, type ZoneRates, countsAsRevenue, netMinor, revenueByCurrency, normalizeCoupon, type ShipScope } from "@/lib/shop";
import { currencySymbol, formatMinor, formatPrice, shopCurrency } from "@/lib/currency";
import { convertShipping, inrRate } from "@/lib/priceConvert";

/** The starting shipping rates (written in rupees) in the shop currency. */
const defaultShippingFor = (c: string) => {
  const rate = c === "INR" ? null : inrRate(c);
  return rate ? convertShipping(DEFAULT_SHIPPING, rate) : DEFAULT_SHIPPING;
};
import Select from "../Select";
import Overlay from "../Overlay";
import { Stars } from "../ui";
import { Pen, Plus, Trash } from "../Icons";

/* ---------- shared bits ---------- */
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-ink/15 p-8 text-center text-sm text-muted">{children}</p>;
}

function Table({ head, children, min = 720 }: { head: string[]; children: ReactNode; min?: number }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-ink/10">
      <table className="w-full text-sm" style={{ minWidth: min }}>
        <thead className="bg-[#F6F3EF] text-left text-xs uppercase tracking-wider text-muted">
          <tr>{head.map((h) => <th key={h} className="p-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-ink/10">{children}</tbody>
      </table>
    </div>
  );
}

function Pill({ tone, children }: { tone: "green" | "red" | "amber" | "grey" | "blue"; children: ReactNode }) {
  const c = { green: "bg-[#E3F1E6] text-[#2F6B3A]", red: "bg-[#F8E1E1] text-[#7A2E2E]", amber: "bg-gold/20 text-[#7A5418]", grey: "bg-[#EEEBE7] text-ink/70", blue: "bg-[#E1ECF6] text-[#1F4E79]" }[tone];
  return <span className={clsx("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", c)}>{children}</span>;
}

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="rounded-2xl bg-[#F6F3EF] p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 truncate text-xl font-semibold">{value}</p>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  );
}

function NumField({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} type="number" min={0} step="any" value={value} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} className="input" />
    </div>
  );
}

/* ================= Payments ================= */
export function PaymentsSection() {
  const orders = useData((s) => s.orders);
  const returns = useData((s) => s.returns);
  const refundRequested = new Set(returns.filter((r) => r.status === "Refunded").map((r) => r.orderId));
  // Payment status comes from the order (set only by a verified gateway webhook once one is connected).
  const state = (o: (typeof orders)[number]) => {
    const p = o.paymentStatus ?? "pending";
    if (p === "paid") return { t: "Paid", tone: "green" as const };
    if (p === "refunded") return { t: "Refunded", tone: "grey" as const };
    if (p === "partially_refunded") return { t: "Part refunded", tone: "grey" as const };
    if (p === "failed") return { t: "Failed", tone: "red" as const };
    return o.status === "Cancelled" ? { t: "Cancelled, unpaid", tone: "grey" as const } : { t: "Awaiting payment", tone: "amber" as const };
  };
  const received = orders.filter((o) => o.currency === shopCurrency()).reduce((s, o) => s + netMinor(o) / 100, 0);
  const due = orders.filter((o) => o.status !== "Cancelled" && (o.paymentStatus ?? "pending") === "pending").reduce((s, o) => s + o.total, 0);

  if (!orders.length) return <Empty>No payments yet. They appear here when customers place orders.</Empty>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Received, net of refunds" value={formatPrice(received)} />
        <Stat label="Awaiting payment" value={formatPrice(due)} note="not counted as revenue" />
      </div>
      <Table head={["Order", "Date", "Customer", "Method", "Amount", "Payment"]}>
        {orders.map((o) => (
          <tr key={o.id}>
            <td className="p-3 font-mono font-semibold">{o.id}</td>
            <td className="p-3">{fmtDate(o.createdAt)}</td>
            <td className="p-3">{o.address.name}<br /><span className="text-xs text-muted">{o.email}</span></td>
            <td className="p-3">{o.paymentMethod}</td>
            <td className="p-3 font-semibold">{formatPrice(o.total)}</td>
            <td className="p-3"><Pill tone={state(o).tone}>{state(o).t}</Pill>{refundRequested.has(o.id) && o.paymentStatus !== "refunded" && <span className="mt-1 block text-xs text-muted">Return marked refunded</span>}</td>
          </tr>
        ))}
      </Table>
      <p className="text-xs text-muted">No payment gateway is connected yet, so orders stay &quot;Awaiting payment&quot; and revenue counts only paid orders.</p>
    </div>
  );
}

/* ================= Returns ================= */
const RETURN_TONE: Record<ReturnStatus, "amber" | "blue" | "red" | "green"> = { Requested: "amber", Approved: "blue", Rejected: "red", Received: "blue", Refunded: "green" };
export function ReturnsSection() {
  const returns = useData((s) => s.returns);
  const orders = useData((s) => s.orders);
  const setStatus = useData((s) => s.setReturnStatus);
  const refund = useData((s) => s.refundReturn);
  const toast = useUI((s) => s.toast);
  if (!returns.length) return <Empty>No return requests. Customers can request a return from their account once an order is delivered.</Empty>;
  const move = async (r: (typeof returns)[number], v: ReturnStatus) => {
    let note: string | undefined;
    if (v === "Received") {
      note = prompt(`Quality check for ${r.id}: what condition are the books in?`) ?? undefined;
      if (!note) return;
    }
    if (await setStatus(r.id, v, note)) toast(`${r.id} marked ${v}. The customer has been emailed.`);
  };
  const doRefund = async (r: (typeof returns)[number], o: (typeof orders)[number] | undefined) => {
    const left = o ? (o.totalMinor ?? 0) - (o.amountRefundedMinor ?? 0) : 0;
    const input = prompt(`Refund how much for ${r.id}? (${o?.currency ?? ""}, at most ${(left / 100).toFixed(2)})`, (left / 100).toFixed(2));
    if (input === null) return;
    const minor = Math.round(Number(input.replace(",", ".")) * 100);
    if (!Number.isFinite(minor) || minor <= 0) return toast("Enter an amount above 0.", { tone: "error" });
    if (!confirm(`Refund ${formatMinor(minor, o?.currency)} through Stripe now?`)) return;
    if (await refund(r.id, minor === left ? undefined : minor)) toast(`Refund sent to Stripe. A credit note is issued when Stripe confirms.`);
  };
  return (
    <Table head={["Return", "Order", "Customer", "Reason & photos", "Amount", "Status"]} min={900}>
      {returns.map((r) => {
        const o = orders.find((x) => x.id === r.orderId);
        return (
          <tr key={r.id}>
            <td className="p-3"><span className="font-mono font-semibold">{r.id}</span><br /><span className="text-xs text-muted">{fmtDate(r.createdAt)}</span></td>
            <td className="p-3 font-mono">{r.orderId}</td>
            <td className="p-3">{o?.address.name ?? "—"}<br /><span className="text-xs text-muted">{r.email}</span></td>
            <td className="max-w-[260px] p-3">
              {r.reason}
              {!!r.photos?.length && (
                <span className="mt-2 flex gap-1.5">
                  {r.photos.map((p, i) => (
                    <a key={p} href={p} target="_blank" rel="noopener noreferrer" aria-label={`Photo ${i + 1} of ${r.id}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p} alt="" className="h-12 w-12 rounded object-cover ring-1 ring-ink/10" />
                    </a>
                  ))}
                </span>
              )}
              {r.qcNote && <span className="mt-1 block text-xs text-muted">Check: {r.qcNote}</span>}
            </td>
            <td className="p-3 font-semibold">{o ? formatMinor(o.totalMinor ?? Math.round(o.total * 100), o.currency) : "—"}{r.refundMinor ? <span className="block text-xs font-normal text-muted">refunded {formatMinor(r.refundMinor, o?.currency)}</span> : null}</td>
            <td className="p-3">
              <Pill tone={RETURN_TONE[r.status]}>{r.status}</Pill>
              <span className="mt-2 flex flex-wrap gap-2">
                {RETURN_TRANSITIONS[r.status].filter((v) => v !== "Refunded").map((v) => (
                  <button key={v} type="button" onClick={() => void move(r, v)} className="text-xs font-semibold underline">{v === "Received" ? "Mark received" : v === "Approved" ? "Approve" : "Reject"}</button>
                ))}
                {r.status === "Received" && <button type="button" onClick={() => void doRefund(r, o)} className="text-xs font-semibold text-[#7A2E2E] underline">Refund…</button>}
              </span>
            </td>
          </tr>
        );
      })}
    </Table>
  );
}

/* ================= Contents ================= */
export function ContentsSection() {
  const content = useData((s) => s.content);
  const setContent = useData((s) => s.setContent);
  const toast = useUI((s) => s.toast);
  const [msgs, setMsgs] = useState<string[]>(content.announcements);
  const [title, setTitle] = useState(content.heroTitle);
  const [sub, setSub] = useState(content.heroSubtitle);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = msgs.map((m) => m.trim()).filter(Boolean);
    if (!clean.length) return toast("Add at least one announcement message.", { tone: "error" });
    if (!title.trim()) return toast("The home page heading can\x27t be empty.", { tone: "error" });
    setMsgs(clean);
    setContent({ announcements: clean, heroTitle: title.trim(), heroSubtitle: sub.trim() }).then((ok) => ok && toast("Site content saved"));
  };
  const reset = () => { setMsgs(DEFAULT_CONTENT.announcements); setTitle(DEFAULT_CONTENT.heroTitle); setSub(DEFAULT_CONTENT.heroSubtitle); };

  return (
    <form onSubmit={save} className="space-y-6">
      <fieldset className="rounded-2xl border border-ink/10 p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold">Announcement bar (top of every page)</legend>
        <div className="mt-2 space-y-2">
          {msgs.map((m, i) => (
            <div key={i} className="flex gap-2">
              <input value={m} onChange={(e) => setMsgs(msgs.map((x, k) => (k === i ? e.target.value : x)))} aria-label={`Message ${i + 1}`} className="input" />
              <button type="button" onClick={() => setMsgs(msgs.filter((_, k) => k !== i))} className="icon-btn shrink-0 text-[#7A2E2E]" aria-label={`Remove message ${i + 1}`}><Trash size={16} /></button>
            </div>
          ))}
          <button type="button" onClick={() => setMsgs([...msgs, ""])} className="btn-ghost btn-sm ring-1 ring-ink/10"><Plus size={14} /> Add message</button>
        </div>
      </fieldset>
      <fieldset className="rounded-2xl border border-ink/10 p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold">Home page hero</legend>
        <div className="mt-2 space-y-4">
          <div><label htmlFor="ct-title" className="label">Heading</label><input id="ct-title" value={title} onChange={(e) => setTitle(e.target.value)} className="input" /></div>
          <div><label htmlFor="ct-sub" className="label">Subtitle</label><textarea id="ct-sub" rows={2} value={sub} onChange={(e) => setSub(e.target.value)} className="input" /></div>
        </div>
      </fieldset>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button type="button" onClick={reset} className="btn-ghost ring-1 ring-ink/10">Restore defaults</button>
        <div className="flex gap-3"><Link href="/" target="_blank" className="btn-ghost ring-1 ring-ink/10">Preview site</Link><button className="btn-gold px-8">Save content</button></div>
      </div>
    </form>
  );
}

/* ================= Inventory ================= */
export function InventorySection() {
  const catalog = useCatalog();
  const patch = useData((s) => s.patchBook);
  const [filter, setFilter] = useState<"all" | "low" | "out" | "preorder">("all");
  const physical = catalog.filter((b) => b.format !== "eBook");
  const groups = {
    all: physical,
    low: physical.filter((b) => b.status === "in_stock" && b.stock > 0 && b.stock <= 10),
    out: physical.filter((b) => b.status === "out_of_stock" || (b.status === "in_stock" && b.stock === 0)),
    preorder: physical.filter((b) => b.status === "preorder"),
  };
  const list = [...groups[filter]].sort((a, b) => a.stock - b.stock);
  const units = physical.filter((b) => b.status !== "preorder").reduce((s, b) => s + b.stock, 0);
  const value = physical.filter((b) => b.status !== "preorder").reduce((s, b) => s + b.stock * b.price, 0);
  const tabs: [typeof filter, string][] = [["all", `All (${groups.all.length})`], ["low", `Low stock (${groups.low.length})`], ["out", `Out of stock (${groups.out.length})`], ["preorder", `Pre-order (${groups.preorder.length})`]];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Units in stock" value={units} />
        <Stat label="Stock value" value={formatPrice(value)} note="at selling price" />
        <Stat label="Low stock" value={groups.low.length} note="10 or fewer" />
        <Stat label="Out of stock" value={groups.out.length} />
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k} className={clsx("rounded-full px-3.5 py-1.5 text-sm font-medium", filter === k ? "bg-ink text-cream" : "bg-[#F6F3EF] text-ink/70 hover:text-ink")}>{l}</button>
        ))}
      </div>
      {list.length === 0 ? <Empty>Nothing here.</Empty> : (
        <Table head={["Book", "Format", "Status", "Stock", "Adjust"]} min={640}>
          {list.map((b) => (
            <tr key={b.id}>
              <td className="p-3">
                <div className="flex items-center gap-3">
                  <span className="relative h-11 w-8 shrink-0 overflow-hidden rounded"><Image src={b.cover} alt="" fill sizes="32px" className="object-cover" /></span>
                  <span className="max-w-[260px] truncate font-medium">{b.titleEn ?? b.title}</span>
                </div>
              </td>
              <td className="p-3">{b.format}</td>
              <td className="p-3">
                {b.status === "preorder" ? <Pill tone="blue">Pre-order</Pill> : b.stock === 0 || b.status === "out_of_stock" ? <Pill tone="red">Out of stock</Pill> : b.stock <= 10 ? <Pill tone="amber">Low</Pill> : <Pill tone="green">In stock</Pill>}
              </td>
              <td className="p-3 text-base font-semibold tabular-nums">{b.stock}</td>
              <td className="p-3">
                <div className="flex items-center gap-1.5">
                  <button onClick={() => patch(b.id, { stock: Math.max(0, b.stock - 1) })} className="icon-btn h-8 w-8 ring-1 ring-ink/10" aria-label={`Remove one ${b.titleEn ?? b.title}`}>−</button>
                  <button onClick={() => patch(b.id, { stock: b.stock + 1 })} className="icon-btn h-8 w-8 ring-1 ring-ink/10" aria-label={`Add one ${b.titleEn ?? b.title}`}>+</button>
                  <button onClick={() => patch(b.id, { stock: b.stock + 10 })} className="btn-ghost btn-sm ring-1 ring-ink/10">+10</button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

/* ================= Shipping ================= */
export function ShippingSection() {
  const saved = useData((s) => s.shipping);
  const setShipping = useData((s) => s.setShipping);
  const toast = useUI((s) => s.toast);
  const [r, setR] = useState<ShippingRates>(() => normalizeShipping(saved));
  const cur = currencySymbol();
  const setStd = (z: ZoneId, patch: Partial<ZoneRates["std"]>) => setR({ ...r, [z]: { ...r[z], std: { ...r[z].std, ...patch } } });
  const setExp = (z: ZoneId, patch: Partial<NonNullable<ZoneRates["exp"]>> | null) =>
    setR({ ...r, [z]: { ...r[z], exp: patch === null ? null : { ...(r[z].exp ?? { base: 0, perExtra500g: 0, eta: "5–8 business days" }), ...patch } } });
  const text = (id: string, label: string, value: string, on: (v: string) => void) => (
    <div><label htmlFor={id} className="label">{label}</label><input id={id} value={value} onChange={(e) => on(e.target.value)} className="input" /></div>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); setShipping(r).then((ok) => ok && toast("Shipping rates saved")); }} className="space-y-5">
      <p className="text-sm text-muted">Each price covers the first 500 g of a parcel; every further 500 g (or part) adds the &quot;extra 500 g&quot; amount. Books without a weight count as 400 g (paperback) or 700 g (hardcover).</p>
      {SHIPPING_ZONES.map((z) => (
        <fieldset key={z} className="rounded-2xl border border-ink/10 p-4 sm:p-5">
          <legend className="px-1 text-sm font-semibold">{ZONE_NAMES[z]}</legend>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-muted">Standard</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-4">
            <NumField id={`sh-${z}-sb`} label={`First 500 g (${cur})`} value={r[z].std.base} onChange={(n) => setStd(z, { base: n })} />
            <NumField id={`sh-${z}-se`} label={`Each extra 500 g (${cur})`} value={r[z].std.perExtra500g} onChange={(n) => setStd(z, { perExtra500g: n })} />
            <NumField id={`sh-${z}-sf`} label={`Free over (${cur}, 0 = never)`} value={r[z].std.freeOver ?? 0} onChange={(n) => setStd(z, { freeOver: n > 0 ? n : null })} />
            {text(`sh-${z}-st`, "Delivery time", r[z].std.eta, (v) => setStd(z, { eta: v }))}
          </div>
          <label className="mt-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <input type="checkbox" checked={!!r[z].exp} onChange={(e) => setExp(z, e.target.checked ? {} : null)} className="accent-[#A87A2A]" /> Express
          </label>
          {r[z].exp && (
            <div className="mt-2 grid gap-4 sm:grid-cols-4">
              <NumField id={`sh-${z}-eb`} label={`First 500 g (${cur})`} value={r[z].exp!.base} onChange={(n) => setExp(z, { base: n })} />
              <NumField id={`sh-${z}-ee`} label={`Each extra 500 g (${cur})`} value={r[z].exp!.perExtra500g} onChange={(n) => setExp(z, { perExtra500g: n })} />
              {text(`sh-${z}-et`, "Delivery time", r[z].exp!.eta, (v) => setExp(z, { eta: v }))}
            </div>
          )}
        </fieldset>
      ))}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button type="button" onClick={() => setR(defaultShippingFor(shopCurrency()))} className="btn-ghost ring-1 ring-ink/10">Restore defaults</button>
        <button className="btn-gold px-8">Save rates</button>
      </div>
      <p className="text-xs text-muted">Checkout, the cart&apos;s free-shipping bar, the shipping policy and the order totals use these rates straight away.</p>
    </form>
  );
}

/* ================= Customers ================= */
export function CustomersSection() {
  const customers = useData((s) => s.customers);
  const orders = useData((s) => s.orders);
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const m = new Map<string, { name: string; email: string; registered: boolean; orders: number; spent: number; last?: string }>();
    for (const u of customers) m.set(u.email, { name: u.name, email: u.email, registered: true, orders: 0, spent: 0 });
    for (const o of orders) {
      const k = o.email.toLowerCase();
      const row = m.get(k) ?? { name: o.address.name, email: k, registered: false, orders: 0, spent: 0 };
      row.orders++; if (countsAsRevenue(o)) row.spent += o.total;
      if (!row.last || o.createdAt > row.last) row.last = o.createdAt;
      m.set(k, row);
    }
    return [...m.values()].sort((a, b) => b.spent - a.spent);
  }, [customers, orders]);
  const list = rows.filter((r) => !q || `${r.name} ${r.email}`.toLowerCase().includes(q.toLowerCase()));
  if (!rows.length) return <Empty>No customers yet. They appear here when people sign up or place an order.</Empty>;
  return (
    <div className="space-y-4">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers…" aria-label="Search customers" className="input max-w-xs" />
      <Table head={["Customer", "Account", "Orders", "Paid total", "Last order"]}>
        {list.map((r) => (
          <tr key={r.email}>
            <td className="p-3">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-cream">{r.name.charAt(0).toUpperCase()}</span>
                <span>{r.name}<br /><a href={`mailto:${r.email}`} className="text-xs text-muted hover:underline">{r.email}</a></span>
              </div>
            </td>
            <td className="p-3">{r.registered ? <Pill tone="green">Registered</Pill> : <Pill tone="grey">Guest</Pill>}</td>
            <td className="p-3">{r.orders}</td>
            <td className="p-3 font-semibold">{formatPrice(r.spent)}</td>
            <td className="p-3">{r.last ? fmtDate(r.last) : "—"}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}

/* ================= Coupons ================= */
const EMPTY_COUPON: Coupon = normalizeCoupon({ code: "", label: "", type: "pct", value: 10, active: true });
const SHIP_SCOPE_LABEL: Record<ShipScope, string> = {
  domestic_standard: "India, standard shipping only",
  domestic_all: "India, standard and express",
  all_standard: "Standard shipping, any country (never international express)",
};
/** ISO date → YYYY-MM-DD in shop time (IST) for a date input; the server reads it back as IST. */
const dateInput = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "");
function couponRules(c: Coupon) {
  const r: string[] = [];
  if (c.minOrder) r.push(`min ${formatPrice(c.minOrder)}`);
  if (c.startsAt) r.push(`from ${dateInput(c.startsAt)}`);
  if (c.expiresAt) r.push(`until ${dateInput(c.expiresAt)}`);
  if (c.maxUsesTotal) r.push(`${c.maxUsesTotal} uses total`);
  if (c.maxUsesPerUser) r.push(`${c.maxUsesPerUser} per customer`);
  if (c.type === "ship") r.push(SHIP_SCOPE_LABEL[c.appliesToShipping]);
  return r.join(" · ") || "No limits";
}
export function CouponsSection() {
  const coupons = useData((s) => s.adminCoupons);
  const uses = useData((s) => s.couponUses);
  const save = useData((s) => s.saveCoupon);
  const del = useData((s) => s.deleteCoupon);
  const toast = useUI((s) => s.toast);
  const [edit, setEdit] = useState<{ c: Coupon; original?: string } | null>(null);
  const [err, setErr] = useState("");
  const describe = (c: Coupon) => (c.type === "pct" ? `${c.value}% off` : c.type === "flat" ? `${formatPrice(c.value)} off` : "Free shipping");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const code = edit.c.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) return setErr("Use 3–20 letters or numbers, no spaces.");
    if (code !== edit.original && coupons.some((c) => c.code === code)) return setErr("That code already exists.");
    if (edit.c.type === "pct" && (edit.c.value <= 0 || edit.c.value > 90)) return setErr("Percentage must be between 1 and 90.");
    if (edit.c.type === "flat" && edit.c.value <= 0) return setErr("Enter an amount above 0.");
    const error = await save({ ...edit.c, code, label: edit.c.label.trim() || describe(edit.c) }, edit.original);
    if (error) return setErr(error);
    toast(`Coupon ${code} saved`);
    setEdit(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><button onClick={() => { setErr(""); setEdit({ c: EMPTY_COUPON }); }} className="btn-gold"><Plus size={16} /> New coupon</button></div>
      {coupons.length === 0 ? <Empty>No coupons yet.</Empty> : (
        <Table head={["Code", "Discount", "Rules", "Used", "Status", ""]} min={760}>
          {coupons.map((c) => (
            <tr key={c.code}>
              <td className="p-3"><span className="rounded-lg border border-dashed border-ink/25 bg-[#F6F3EF] px-2 py-1 font-mono font-semibold">{c.code}</span></td>
              <td className="p-3">{describe(c)}<span className="block text-xs text-muted">{c.label}</span></td>
              <td className="p-3 text-xs text-muted">{couponRules(c)}</td>
              <td className="p-3">{uses[c.code] ?? 0}{c.maxUsesTotal ? ` / ${c.maxUsesTotal}` : ""}</td>
              <td className="p-3">
                <button onClick={() => save({ ...c, active: !c.active }, c.code).then((e) => e && toast(e, { tone: "error" }))} className="flex items-center gap-2" aria-label={`${c.active ? "Disable" : "Enable"} ${c.code}`}>
                  <span className={clsx("relative h-5 w-9 rounded-full transition", c.active ? "bg-[#2F6B3A]" : "bg-ink/20")}><span className={clsx("absolute top-0.5 h-4 w-4 rounded-full bg-white transition", c.active ? "left-[18px]" : "left-0.5")} /></span>
                  <span className="text-xs">{c.active ? "Active" : "Off"}</span>
                </button>
              </td>
              <td className="whitespace-nowrap p-3 text-right">
                <button onClick={() => { setErr(""); setEdit({ c, original: c.code }); }} className="icon-btn h-8 w-8 hover:bg-gold/30" aria-label={`Edit ${c.code}`}><Pen size={16} /></button>
                <button onClick={async () => { if (confirm(`Delete coupon ${c.code}?`) && (await del(c.code))) toast("Coupon deleted", { tone: "info" }); }} className="icon-btn h-8 w-8 text-[#7A2E2E]" aria-label={`Delete ${c.code}`}><Trash size={16} /></button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Overlay open={!!edit} onClose={() => setEdit(null)} label="Coupon" className="!max-w-md">
        {edit && (
          <form onSubmit={submit} noValidate className="p-6 md:p-8">
            <h2 className="pr-10 text-2xl font-bold">{edit.original ? `Edit ${edit.original}` : "New coupon"}</h2>
            <div className="mt-5 space-y-4">
              <div><label htmlFor="cp-code" className="label">Code</label><input id="cp-code" value={edit.c.code} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, code: e.target.value.toUpperCase() } })} placeholder="e.g. ONAM20" className="input font-mono uppercase" /></div>
              <div>
                <label htmlFor="cp-type" className="label">Type</label>
                <Select id="cp-type" value={edit.c.type} options={[{ value: "pct", label: "Percentage off" }, { value: "flat", label: `Fixed amount off (${currencySymbol()})` }, { value: "ship", label: "Free shipping" }]} onChange={(v) => setEdit({ ...edit, c: { ...edit.c, type: v as Coupon["type"] } })} />
              </div>
              {edit.c.type !== "ship" && <NumField id="cp-value" label={edit.c.type === "pct" ? "Percentage (%)" : `Amount (${currencySymbol()})`} value={edit.c.value} onChange={(n) => setEdit({ ...edit, c: { ...edit.c, value: n } })} />}
              {edit.c.type === "ship" && (
                <div>
                  <label htmlFor="cp-scope" className="label">Which shipping is free</label>
                  <Select id="cp-scope" value={edit.c.appliesToShipping} options={SHIP_SCOPES.map((v) => ({ value: v, label: SHIP_SCOPE_LABEL[v] }))} onChange={(v) => setEdit({ ...edit, c: { ...edit.c, appliesToShipping: v as ShipScope } })} />
                </div>
              )}
              <NumField id="cp-min" label={`Minimum order (${currencySymbol()}, 0 = none)`} value={edit.c.minOrder} onChange={(n) => setEdit({ ...edit, c: { ...edit.c, minOrder: n } })} />
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="cp-start" className="label">Starts (optional)</label><input id="cp-start" type="date" value={dateInput(edit.c.startsAt)} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, startsAt: e.target.value || null } })} className="input" /></div>
                <div><label htmlFor="cp-end" className="label">Ends (optional)</label><input id="cp-end" type="date" value={dateInput(edit.c.expiresAt)} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, expiresAt: e.target.value || null } })} className="input" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NumField id="cp-total" label="Total uses (0 = no limit)" value={edit.c.maxUsesTotal ?? 0} onChange={(n) => setEdit({ ...edit, c: { ...edit.c, maxUsesTotal: n || null } })} />
                <NumField id="cp-user" label="Uses per customer (0 = no limit)" value={edit.c.maxUsesPerUser ?? 0} onChange={(n) => setEdit({ ...edit, c: { ...edit.c, maxUsesPerUser: n || null } })} />
              </div>
              <div><label htmlFor="cp-label" className="label">Text shown at checkout (optional)</label><input id="cp-label" value={edit.c.label} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, label: e.target.value } })} placeholder={describe(edit.c)} className="input" /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.c.active} onChange={(e) => setEdit({ ...edit, c: { ...edit.c, active: e.target.checked } })} className="accent-[#A87A2A]" /> Active</label>
              {err && <p role="alert" className="text-sm text-[#7A2E2E]">{err}</p>}
            </div>
            <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setEdit(null)} className="btn-ghost ring-1 ring-ink/10">Cancel</button><button className="btn-gold px-8">Save</button></div>
          </form>
        )}
      </Overlay>
    </div>
  );
}

/* ================= Reviews ================= */
const REVIEW_TONE = { pending: "amber", approved: "green", rejected: "red" } as const;
export function ReviewsSection() {
  const reviews = useData((s) => s.allReviews);
  const catalog = useCatalog();
  const del = useData((s) => s.deleteReview);
  const setStatus = useData((s) => s.setReviewStatus);
  const reply = useData((s) => s.replyToReview);
  const toast = useUI((s) => s.toast);
  if (!reviews.length) return <Empty>No customer reviews yet. Reviews from customers who received a book appear here for you to approve.</Empty>;
  const pending = reviews.filter((r) => r.status === "pending").length;
  return (
    <>
    <p className="mb-3 text-sm text-muted">Only approved reviews are shown on the site. {pending > 0 && <strong>{pending} waiting for you.</strong>}</p>
    <ul className="space-y-3">
      {reviews.map((r) => {
        const b = getBookById(catalog, r.bookId);
        return (
          <li key={r.id} className="flex gap-4 rounded-2xl border border-ink/10 p-4">
            {b && <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded"><Image src={b.cover} alt="" fill sizes="44px" className="object-cover" /></span>}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong>{r.name}</strong><Stars rating={r.rating} size={13} /><span className="text-xs text-muted">{fmtDate(r.date)}</span>
                <Pill tone={REVIEW_TONE[r.status ?? "pending"]}>{r.status ?? "pending"}</Pill>
                {r.verified && <span className="text-xs font-semibold text-[#2F6B3A]">Verified purchase</span>}
              </div>
              {b && <Link href={`/book/${b.slug}`} className="text-xs text-muted hover:underline">on {b.titleEn ?? b.title}</Link>}
              <p className="mt-1 text-sm text-ink/85">{r.text}</p>
              {!!r.photos?.length && <span className="mt-2 flex gap-1.5">{r.photos.map((p) => <a key={p} href={p} target="_blank" rel="noopener noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={p} alt="" className="h-12 w-12 rounded object-cover" /></a>)}</span>}
              {r.reply && <p className="mt-2 rounded-lg bg-page px-3 py-2 text-xs"><strong>Your reply:</strong> {r.reply.text}</p>}
              <div className="mt-2 flex gap-2">
                {r.status !== "approved" && <button onClick={async () => { if (await setStatus(r.id, "approved")) toast("Review approved: it's now on the site"); }} className="btn-gold btn-sm">Approve</button>}
                {r.status !== "rejected" && <button onClick={async () => { if (await setStatus(r.id, "rejected")) toast("Review rejected", { tone: "info" }); }} className="btn-ghost btn-sm">Reject</button>}
                <button onClick={async () => { const t = prompt("Public reply under this review (leave empty to remove):", r.reply?.text ?? ""); if (t !== null && (await reply(r.id, t))) toast(t.trim() ? "Reply saved" : "Reply removed"); }} className="btn-ghost btn-sm">{r.reply ? "Edit reply" : "Reply"}</button>
              </div>
            </div>
            <button onClick={async () => { if (confirm("Delete this review?") && (await del(r.id))) toast("Review deleted", { tone: "info" }); }} className="icon-btn h-8 w-8 shrink-0 text-[#7A2E2E]" aria-label={`Delete review by ${r.name}`}><Trash size={16} /></button>
          </li>
        );
      })}
    </ul>
    </>
  );
}

/* ================= Reports ================= */
function Bars({ rows, money }: { rows: [string, number][]; money?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.length) return <p className="text-sm text-muted">No data yet.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map(([k, v]) => (
        <li key={k}>
          <div className="flex justify-between text-sm"><span className="truncate pr-3">{k}</span><span className="font-semibold tabular-nums">{money ? formatPrice(v) : v}</span></div>
          <div className="mt-1 h-2 rounded-full bg-[#EEEBE7]"><div className="h-full rounded-full bg-ink" style={{ width: `${(v / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
export function ReportsSection() {
  const orders = useData((s) => s.orders);
  const catalog = useCatalog();
  const cats = useCategories();
  // Revenue, order count and sales use paid orders only; "Orders by status" shows every order.
  const live = orders.filter(countsAsRevenue);
  // Paid money minus refunds, per currency the orders were charged in (the main figures use the shop currency).
  const perCurrency = revenueByCurrency(orders);
  const returns = useData((s) => s.returns);
  const couponUses = useData((s) => s.couponUses);
  const coupons = useData((s) => s.adminCoupons);
  const ops = opsMetrics(orders, returns);
  const main = perCurrency[shopCurrency()] ?? { netMinor: 0, orders: 0, refundedMinor: 0 };
  const revenue = main.netMinor / 100;
  const units = live.reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0);
  const byStatus = [...ORDER_FLOW, ...ORDER_EXCEPTIONS].map((st) => [st, orders.filter((o) => o.status === st).length] as [string, number]);
  const byCat = new Map<string, number>(); const byBook = new Map<string, number>();
  for (const o of live) for (const i of o.items) {
    const b = catalog.find((x) => x.id === i.id);
    const cat = cats.find((c) => c.slug === b?.category)?.name ?? "Other";
    byCat.set(cat, (byCat.get(cat) ?? 0) + i.price * i.qty);
    byBook.set(i.title, (byBook.get(i.title) ?? 0) + i.qty);
  }
  const sortDesc = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue (net of refunds)" value={formatPrice(revenue)} note={main.refundedMinor ? `${formatMinor(main.refundedMinor, shopCurrency())} refunded` : undefined} />
        <Stat label="Paid orders" value={live.length} note={`${orders.length - live.length} unpaid or cancelled`} />
        <Stat label="Average order" value={formatPrice(main.orders ? Math.round((revenue / main.orders) * 100) / 100 : 0)} />
        <Stat label="Books sold" value={units} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Returns" value={`${ops.returnsPct}%`} note={`${ops.returns} of ${ops.delivered} delivered orders`} />
        <Stat label="Returned to origin (RTO)" value={`${ops.rtoPct}%`} note={`${ops.rto} of ${ops.shipped} shipped`} />
        <Stat label="Refunded" value={Object.entries(ops.refundedMinor).map(([c, v]) => formatMinor(v, c)).join(" + ") || formatPrice(0)} />
        <Stat label="Coupon uses" value={Object.values(couponUses).reduce((a, b) => a + b, 0)} note="not counting cancelled orders" />
      </div>
      {Object.keys(couponUses).length > 0 && (
        <Table head={["Coupon", "Uses", "Limit"]} min={360}>
          {Object.entries(couponUses).sort((a, b) => b[1] - a[1]).map(([code, n]) => {
            const c = coupons.find((x) => x.code === code);
            return <tr key={code}><td className="p-3 font-mono font-semibold">{code}</td><td className="p-3">{n}</td><td className="p-3 text-muted">{c?.maxUsesTotal ?? "none"}</td></tr>;
          })}
        </Table>
      )}
      {Object.keys(perCurrency).length > 1 && (
        <Table head={["Currency", "Paid orders", "Refunded", "Net revenue"]} min={480}>
          {Object.entries(perCurrency).map(([c, r]) => (
            <tr key={c}><td className="p-3 font-semibold">{c}</td><td className="p-3">{r.orders}</td><td className="p-3">{formatMinor(r.refundedMinor, c)}</td><td className="p-3 font-semibold">{formatMinor(r.netMinor, c)}</td></tr>
          ))}
        </Table>
      )}
      {!orders.length && <Empty>Reports fill in as orders come in.</Empty>}
      {orders.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-ink/10 p-4"><p className="mb-3 font-semibold">Orders by status</p><Bars rows={byStatus} /></div>
          <div className="rounded-2xl border border-ink/10 p-4"><p className="mb-3 font-semibold">Revenue by category</p><Bars rows={sortDesc(byCat).slice(0, 6)} money /></div>
          <div className="rounded-2xl border border-ink/10 p-4"><p className="mb-3 font-semibold">Best-selling books</p><Bars rows={sortDesc(byBook).slice(0, 6)} /></div>
        </div>
      )}
    </div>
  );
}

/* ================= Enquiries ================= */
export function EnquiriesSection() {
  const list = useData((s) => s.enquiries);
  const setStatus = useData((s) => s.setEnquiryStatus);
  const del = useData((s) => s.deleteEnquiry);
  const toast = useUI((s) => s.toast);
  const [open, setOpen] = useState<string | null>(null);
  if (!list.length) return <Empty>No enquiries yet. Messages sent from the Contact page appear here.</Empty>;
  const tone = (s: EnquiryStatus) => (s === "New" ? "amber" : s === "Replied" ? "green" : "grey");
  return (
    <ul className="space-y-3">
      {list.map((e) => (
        <li key={e.id} className={clsx("rounded-2xl border p-4", e.status === "New" ? "border-gold/60 bg-gold/5" : "border-ink/10")}>
          <button
            className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-left"
            onClick={() => { setOpen(open === e.id ? null : e.id); if (e.status === "New") setStatus(e.id, "Read"); }}
            aria-expanded={open === e.id}
          >
            <strong>{e.name}</strong>
            <span className="text-xs text-muted">{e.email}</span>
            <Pill tone="grey">{e.topic}</Pill>
            <Pill tone={tone(e.status)}>{e.status}</Pill>
            <span className="ml-auto text-xs text-muted">{fmtDate(e.createdAt)}</span>
            {open !== e.id && <span className="w-full truncate text-sm text-ink/70">{e.message}</span>}
          </button>
          {open === e.id && (
            <div className="mt-3 border-t border-ink/10 pt-3">
              <p className="whitespace-pre-line text-sm">{e.message}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.topic}`)}`} onClick={() => setStatus(e.id, "Replied")} className="btn-gold btn-sm">Reply by email</a>
                {e.status !== "Replied" && <button onClick={() => setStatus(e.id, "Replied")} className="btn-ghost btn-sm ring-1 ring-ink/10">Mark replied</button>}
                <button onClick={async () => { if (confirm("Delete this enquiry?") && (await del(e.id))) toast("Enquiry deleted", { tone: "info" }); }} className="btn-ghost btn-sm text-[#7A2E2E]"><Trash size={14} /> Delete</button>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}


/* ================= Pre-books ================= */
const PB_STATUSES: readonly PreBookStatus[] = PREBOOK_STATUSES;
export function PreBooksSection() {
  const list = useData((s) => s.prebookings);
  const setStatus = useData((s) => s.setPreBookingStatus);
  const del = useData((s) => s.deletePreBooking);
  const toast = useUI((s) => s.toast);
  const [filter, setFilter] = useState<"all" | PreBookType>("all");
  if (!list.length) return <Empty>No pre-book requests yet. Requests from the Pre-Order page appear here.</Empty>;
  const shown = filter === "all" ? list : list.filter((p) => p.type === filter);
  const count = (t: PreBookType) => list.filter((p) => p.type === t).length;
  const tone = (s: PreBookStatus) => (s === "New" ? "amber" : s === "Fulfilled" ? "green" : s === "Cancelled" ? "red" : "blue");
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="All requests" value={list.length} note={`${list.filter((p) => p.status === "New").length} new`} />
        <Stat label="Featured books" value={count("featured")} note="from the book cards" />
        <Stat label="General requests" value={count("general")} note="from Pre-book Your Favorites" />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter pre-books">
        {([["all", "All"], ["featured", "Featured"], ["general", "General"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k} className={clsx("rounded-full px-4 py-1.5 text-sm font-medium", filter === k ? "bg-ink text-cream" : "bg-[#F6F3EF] text-ink/70 hover:text-ink")}>{l}</button>
        ))}
      </div>
      <ul className="space-y-3">
        {shown.map((p) => (
          <li key={p.id} className={clsx("rounded-2xl border p-4", p.status === "New" ? "border-gold/60 bg-gold/5" : "border-ink/10")}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Pill tone={p.type === "featured" ? "blue" : "grey"}>{p.type === "featured" ? "Featured book" : "General request"}</Pill>
              <strong>{p.name}</strong>
              <a href={`mailto:${p.email}`} className="text-xs text-muted underline-offset-2 hover:underline">{p.email}</a>
              {p.phone && <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="text-xs text-muted">{p.phone}</a>}
              <span className="ml-auto flex items-center gap-2">
                <span className="text-xs text-muted">{fmtDate(p.createdAt)}</span>
                <Select
                  variant="compact"
                  label={`Status for ${p.id}`}
                  value={p.status}
                  onChange={async (v) => { if (await setStatus(p.id, v as PreBookStatus)) toast(`${p.id} marked ${v}`); }}
                  options={PB_STATUSES.map((s) => ({ value: s, label: s }))}
                  buttonClassName={clsx(tone(p.status) === "amber" && "!bg-gold/20", tone(p.status) === "green" && "!bg-[#E3F1E6]", tone(p.status) === "red" && "!bg-[#F8E1E1]", tone(p.status) === "blue" && "!bg-[#E1ECF6]")}
                  align="right"
                />
              </span>
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {p.books.map((b, i) => (
                <li key={i} className="flex gap-2"><span className="font-semibold">{b.qty}×</span><span>{b.title}{b.author && <span className="text-muted"> · {b.author}</span>}</span></li>
              ))}
            </ul>
            {p.notes && <p className="mt-2 whitespace-pre-line rounded-xl bg-[#F6F3EF] p-3 text-sm text-ink/80">{p.notes}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="font-mono">{p.id}</span>
              <span>· {p.quantity} cop{p.quantity === 1 ? "y" : "ies"}</span>
              <a href={`mailto:${p.email}?subject=${encodeURIComponent(`Your pre-booking ${p.id}`)}`} onClick={() => p.status === "New" && setStatus(p.id, "Contacted")} className="btn-gold btn-sm ml-auto">Email customer</a>
              <button onClick={async () => { if (confirm("Delete this pre-book request?") && (await del(p.id))) toast("Pre-book request deleted", { tone: "info" }); }} className="btn-ghost btn-sm text-[#7A2E2E]"><Trash size={14} /> Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ================= Settings ================= */
export function SettingsSection() {
  const user = useData((s) => s.user)!;
  const update = useData((s) => s.updateAccount);
  const toast = useUI((s) => s.toast);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [current, setCurrent] = useState("");
  const [err, setErr] = useState("");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setErr("Enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr("Enter a valid email.");
    if (pw && pw.length < MIN_ADMIN_PASSWORD) return setErr(`The admin password must be at least ${MIN_ADMIN_PASSWORD} characters.`);
    if (pw !== pw2) return setErr("The two passwords don\x27t match.");
    if ((pw || email.trim().toLowerCase() !== user.email) && !current) return setErr("Enter your current password to change your email or password.");
    const res = await update({ name: name.trim(), email, password: pw || undefined, currentPassword: current || undefined });
    if (res) return setErr(res);
    setErr(""); setPw(""); setPw2(""); setCurrent("");
    toast("Admin account updated");
  };

  return (
    <div className="space-y-6">
      <form onSubmit={save} noValidate className="rounded-2xl border border-ink/10 p-4 sm:p-5">
        <p className="text-sm font-semibold">Admin account</p>
        <p className="text-xs text-muted">Use these details to log in to the dashboard.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="st-name" className="label">Name</label><input id="st-name" value={name} onChange={(e) => setName(e.target.value)} className="input" /></div>
          <div><label htmlFor="st-email" className="label">Login email</label><input id="st-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" /></div>
          <div><label htmlFor="st-pw" className="label">New password, {MIN_ADMIN_PASSWORD}+ characters (leave empty to keep)</label><input id="st-pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="input" /></div>
          <div className="sm:col-span-2"><label htmlFor="st-cur" className="label">Current password (needed to change email or password)</label><input id="st-cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className="input" /></div>
          <div><label htmlFor="st-pw2" className="label">Repeat new password</label><input id="st-pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className="input" /></div>
        </div>
        {err && <p role="alert" className="mt-3 text-sm text-[#7A2E2E]">{err}</p>}
        <div className="mt-5 flex justify-end"><button className="btn-gold px-8">Save account</button></div>
      </form>
      <div className="mt-5"><TwoFactor enabled={!!user.twoFactor} required={false} /></div>

    </div>
  );
}
