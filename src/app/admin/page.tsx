"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useCatalog, useCategories, useUI, useData } from "@/lib/store";
import { currencySymbol, formatMinor, formatPrice } from "@/lib/currency";
import { bulkSetOrderStatus, orderHistory, refundOrder, shipOrder } from "@/lib/actions";
import OrderDocuments from "@/components/OrderDocuments";
import { CARRIERS, ORDER_EXCEPTIONS, ORDER_FLOW, ORDER_TRANSITIONS, filterOrders, trackingUrl, isPaidState, type OrderFilter } from "@/lib/shop";
import { PAYMENT_STATUSES, type Book, type Order, type OrderStatus, type StockStatus } from "@/lib/types";
import { Play, Trash, Pen, Globe, Logout, Plus, Cart, Bank, Undo, Box, Tag, FileText, Truck, Users, Ticket, StarLine, Chart, Mail, Gear, BookOpen, Home, Search, Bell, Menu, Close } from "@/components/Icons";
import Overview, { CalendarIcon, DAY, fmtDate, ranges, type Period } from "@/components/admin/Overview";
import Select from "@/components/Select";
import Overlay from "@/components/Overlay";
import EditBookModal from "@/components/admin/EditBookModal";
import AddBookForm from "@/components/admin/AddBookForm";
import CategoriesManager from "@/components/admin/CategoriesManager";
import TutorialModal from "@/components/admin/TutorialModal";
import {
  PaymentsSection, ReturnsSection, ContentsSection, ShippingSection, CustomersSection,
  CouponsSection, ReviewsSection, ReportsSection, EnquiriesSection, PreBooksSection, SettingsSection,
} from "@/components/admin/sections";

const STOCK_OPTIONS = [{ value: "in_stock", label: "In stock" }, { value: "preorder", label: "Pre-order" }, { value: "out_of_stock", label: "Out of stock" }];
/** The current status plus the moves allowed from it (see ORDER_TRANSITIONS). */
const statusOptions = (s: OrderStatus) => [s, ...ORDER_TRANSITIONS[s]].map((v) => ({ value: v, label: v === "Confirmed" && s === "Cancelled" ? "Reinstate (Confirmed)" : s === "Placed" && v === "Placed" ? "Awaiting payment" : v }));
type HistoryRow = { from: string | null; to: string; by: string; note: string | null; at: string };

/** "Mark shipped": carrier + tracking number (link made automatically; "Other" can take its own https link). */
function ShipDialog({ o, onClose }: { o: Order; onClose: () => void }) {
  const loadPrivate = useData((s) => s.loadPrivate);
  const toast = useUI((s) => s.toast);
  const [carrier, setCarrier] = useState<string>("India Post");
  const [num, setNum] = useState("");
  const [link, setLink] = useState("");
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await shipOrder(o.id, { carrier, trackingNumber: num.trim(), trackingUrl: link.trim() });
    if (!r.ok) return setErr(r.error);
    toast(`${o.id} marked as shipped. The customer has been emailed${r.data.tracking?.url ? " the tracking link" : ""}.`);
    onClose();
    void loadPrivate();
  };
  return (
    <Overlay open onClose={onClose} label={`Mark ${o.id} as shipped`} className="!max-w-md">
      <form onSubmit={submit} noValidate className="space-y-4 p-6 md:p-8">
        <h2 className="pr-10 text-2xl font-bold">Mark {o.id} as shipped</h2>
        <div><label htmlFor="sh-carrier" className="label">Carrier</label>
          <select id="sh-carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} className="input">{CARRIERS.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label htmlFor="sh-num" className="label">Tracking number</label><input id="sh-num" value={num} onChange={(e) => setNum(e.target.value)} className="input font-mono" placeholder="e.g. EE123456789IN" /></div>
        {carrier === "Other" && <div><label htmlFor="sh-link" className="label">Tracking link (optional, https://…)</label><input id="sh-link" value={link} onChange={(e) => setLink(e.target.value)} className="input" /></div>}
        {num.trim() && <p className="text-xs text-muted">Tracking link: {trackingUrl(carrier, num, link) ?? "none"}</p>}
        {err && <p role="alert" className="text-sm text-[#7A2E2E]">{err}</p>}
        <div className="flex justify-end gap-3"><button type="button" onClick={onClose} className="btn-ghost ring-1 ring-ink/10">Cancel</button><button className="btn-gold px-6">Mark shipped</button></div>
      </form>
    </Overlay>
  );
}

/** Full or partial refund through Stripe. The order updates when Stripe confirms (webhook); we reload after a moment. */
function RefundButton({ o }: { o: Order }) {
  const loadPrivate = useData((s) => s.loadPrivate);
  const toast = useUI((s) => s.toast);
  const left = (o.totalMinor ?? 0) - (o.amountRefundedMinor ?? 0);
  if (!isPaidState(o.paymentStatus) || left <= 0) return null;
  const go = async () => {
    const input = prompt(`Refund how much of order ${o.id}? (${o.currency}, at most ${(left / 100).toFixed(2)}; leave as is for everything left)`, (left / 100).toFixed(2));
    if (input === null) return;
    const minor = Math.round(Number(input.replace(",", ".")) * 100);
    if (!Number.isFinite(minor) || minor <= 0) return toast("Enter an amount above 0.", { tone: "error" });
    if (!confirm(`Refund ${formatMinor(minor, o.currency)} to the customer now?`)) return;
    const r = await refundOrder(o.id, minor === left ? undefined : minor);
    if (!r.ok) return toast(r.error, { tone: "error" });
    toast(`Refund of ${formatMinor(r.data.amount, r.data.currency)} sent to Stripe. The order updates when Stripe confirms.`);
    setTimeout(() => void loadPrivate(), 4000);
  };
  return <button type="button" onClick={go} className="mr-3 mt-1 text-xs font-semibold text-[#7A2E2E] underline">Refund</button>;
}

function OrderHistory({ id }: { id: string }) {
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [open, setOpen] = useState(false);
  const toggle = async () => {
    setOpen(!open);
    if (!rows) { const r = await orderHistory(id); setRows(r.ok ? r.data : []); }
  };
  return (
    <div className="mt-1">
      <button type="button" onClick={toggle} className="text-xs font-semibold text-muted underline" aria-expanded={open}>{open ? "Hide history" : "History"}</button>
      {open && (
        <ol className="mt-1 space-y-0.5 text-xs text-muted">
          {rows === null ? <li>Loading…</li> : rows.length === 0 ? <li>No history yet.</li> : rows.map((r, i) => (
            <li key={i}>{new Date(r.at).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}: {r.from ? `${r.from} → ` : ""}{r.to} <span className="opacity-80">by {r.by}</span>{r.note ? ` (${r.note})` : ""}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function BooksTab({ onAdd }: { onAdd: () => void }) {
  const catalog = useCatalog();
  const patch = useData((s) => s.patchBook);
  const toast = useUI((s) => s.toast);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Book | null>(null);
  const catOptions = useCategories().map((c) => ({ value: c.slug, label: c.name }));
  const list = catalog.filter((b) => !q || `${b.title} ${b.titleEn} ${b.author}`.toLowerCase().includes(q.toLowerCase()));
  const num = (v: string) => (v === "" ? null : Math.max(0, Number(v)));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search books…" aria-label="Search books" className="input max-w-xs" />
        <p className="text-sm text-muted">{list.length} books · changes save instantly</p>
        <button onClick={onAdd} className="btn-gold ml-auto"><Plus size={16} /> Add book</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-page/60 text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="p-3">Book</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Regular {currencySymbol()}</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {list.map((b) => (
              <tr key={`${b.id}-${b.price}-${b.compareAt}-${b.stock}`}>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <span className="relative h-12 w-8 shrink-0 overflow-hidden rounded"><Image src={b.cover} alt="" fill sizes="32px" className="object-cover" /></span>
                    <div className="min-w-0"><Link href={`/book/${b.slug}`} className="block max-w-[220px] truncate font-semibold hover:underline">{b.titleEn ?? b.title}</Link><span className="text-xs text-muted">{b.author}</span></div>
                  </div>
                </td>
                <td className="p-3">
                  <Select variant="compact" label="Category" className="w-36" value={b.category} options={catOptions} onChange={(v) => patch(b.id, { category: v })} />
                </td>
                <td className="p-3"><input type="number" min={0} defaultValue={b.price} onBlur={(e) => patch(b.id, { price: num(e.target.value) ?? b.price })} aria-label="Price" className="w-20 rounded-lg border border-ink/10 px-2 py-1" /></td>
                <td className="p-3"><input type="number" min={0} defaultValue={b.compareAt ?? ""} placeholder="—" onBlur={(e) => patch(b.id, { compareAt: num(e.target.value) })} aria-label="Regular price (for discount)" className="w-20 rounded-lg border border-ink/10 px-2 py-1" /></td>
                <td className="p-3"><input type="number" min={0} defaultValue={b.stock} onBlur={(e) => patch(b.id, { stock: num(e.target.value) ?? 0 })} aria-label="Stock" className="w-20 rounded-lg border border-ink/10 px-2 py-1" /></td>
                <td className="p-3">
                  <Select variant="compact" label="Status" className="w-36" value={b.status} options={STOCK_OPTIONS} onChange={(v) => patch(b.id, { status: v as StockStatus })} />
                </td>
                <td className="whitespace-nowrap p-3">
                  <button onClick={() => setEditing(b)} className="icon-btn h-8 w-8 text-ink hover:bg-gold/30" aria-label={`Edit ${b.titleEn ?? b.title}`} title="Edit"><Pen size={16} /></button>
                  <button onClick={async () => { if (confirm(`Delete “${b.titleEn ?? b.title}”?`) && (await patch(b.id, { deleted: true }))) toast("Book deleted", { tone: "info" }); }} className="icon-btn h-8 w-8 text-[#7A2E2E]" aria-label={`Delete ${b.titleEn ?? b.title}`}><Trash size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <EditBookModal book={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

/** The payment in the Stripe dashboard (test or live, from the publishable key's mode). */
const stripePaymentUrl = (pi: string) => `https://dashboard.stripe.com/${process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith("pk_live_") ? "" : "test/"}payments/${encodeURIComponent(pi)}`;

function OrdersTab() {
  const allOrders = useData((s) => s.orders);
  const [shipping, setShipping] = useState<Order | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const loadPrivate = useData((s) => s.loadPrivate);
  const toast = useUI((s) => s.toast);
  const bulk = async (status: "Packed" | "Shipped") => {
    if (!picked.size || !confirm(`Mark ${picked.size} order(s) as ${status.toLowerCase()}?${status === "Shipped" ? " No tracking numbers will be recorded." : ""}`)) return;
    const r = await bulkSetOrderStatus([...picked], status);
    if (!r.ok) return toast(r.error, { tone: "error" });
    const failed = r.data.filter((x) => !x.ok);
    toast(failed.length ? `${r.data.length - failed.length} done; ${failed.length} skipped: ${failed.map((f) => `${f.id} (${f.error})`).join("; ")}` : `${r.data.length} order(s) marked ${status.toLowerCase()}`, { tone: failed.length ? "error" : "success" });
    setPicked(new Set());
    void loadPrivate();
  };
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const setStatus = useData((s) => s.setOrderStatus);
  const [f, setF] = useState<OrderFilter>({});
  const orders = filterOrders(allOrders, f);
  if (!allOrders.length) return <p className="card p-8 text-center text-muted">No orders yet. They appear here as soon as a customer checks out.</p>;
  const sel = "input !py-2 text-sm";
  return (
    <div className="space-y-3">
    <div className="card flex flex-wrap items-end gap-3 p-4" role="search" aria-label="Filter orders">
      <div className="min-w-[12rem] flex-1"><label htmlFor="of-q" className="label">Search</label><input id="of-q" value={f.q ?? ""} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Order id, email or name" className={sel} /></div>
      <div><label htmlFor="of-s" className="label">Order status</label>
        <select id="of-s" value={f.status ?? ""} onChange={(e) => setF({ ...f, status: e.target.value || undefined })} className={sel}>
          <option value="">All</option>{[...ORDER_FLOW, ...ORDER_EXCEPTIONS].map((s) => <option key={s}>{s}</option>)}
        </select></div>
      <div><label htmlFor="of-p" className="label">Payment</label>
        <select id="of-p" value={f.payment ?? ""} onChange={(e) => setF({ ...f, payment: e.target.value || undefined })} className={sel}>
          <option value="">All</option>{PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select></div>
      <div><label htmlFor="of-from" className="label">From</label><input id="of-from" type="date" value={f.from ?? ""} onChange={(e) => setF({ ...f, from: e.target.value || undefined })} className={sel} /></div>
      <div><label htmlFor="of-to" className="label">To</label><input id="of-to" type="date" value={f.to ?? ""} onChange={(e) => setF({ ...f, to: e.target.value || undefined })} className={sel} /></div>
      <div className="flex w-full flex-wrap items-center gap-2 border-t border-ink/10 pt-3">
        <span className="text-sm">{picked.size} selected</span>
        <button type="button" disabled={!picked.size} onClick={() => void bulk("Packed")} className="btn-ghost btn-sm ring-1 ring-ink/10">Mark packed</button>
        <button type="button" disabled={!picked.size} onClick={() => void bulk("Shipped")} className="btn-ghost btn-sm ring-1 ring-ink/10">Mark shipped</button>
        <a href={`/api/admin/packing-list${picked.size ? `?ids=${encodeURIComponent([...picked].join(","))}` : ""}`} className="btn-ghost btn-sm ring-1 ring-ink/10">Packing list (CSV){picked.size ? "" : ": all paid orders to pack"}</a>
      </div>
      <p className="text-xs text-muted">{orders.length} of {allOrders.length}{(f.q || f.status || f.payment || f.from || f.to) && <button type="button" onClick={() => setF({})} className="ml-2 font-semibold underline">Clear</button>}</p>
    </div>
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="bg-page/60 text-left text-xs uppercase tracking-wider text-muted"><tr><th className="p-3"><input type="checkbox" aria-label="Select all shown orders" checked={orders.length > 0 && orders.every((o) => picked.has(o.id))} onChange={(e) => setPicked(e.target.checked ? new Set(orders.map((o) => o.id)) : new Set())} className="accent-[#A87A2A]" /></th><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Items</th><th className="p-3">Total</th><th className="p-3">Payment</th><th className="p-3">Status</th></tr></thead>
        <tbody className="divide-y divide-ink/10">
          {orders.map((o) => (
            <tr key={o.id}>
              <td className="p-3 align-top"><input type="checkbox" aria-label={`Select ${o.id}`} checked={picked.has(o.id)} onChange={() => toggle(o.id)} className="accent-[#A87A2A]" /></td>
              <td className="p-3"><span className="font-mono font-bold">{o.id}</span><br /><span className="text-xs text-muted">{new Date(o.createdAt).toLocaleDateString()}</span></td>
              <td className="p-3">{o.address.name}<br /><span className="text-xs text-muted">{o.email}</span></td>
              <td className="p-3">{o.items.reduce((s, i) => s + i.qty, 0)}</td>
              <td className="p-3 font-semibold">{formatPrice(o.total)}</td>
              <td className="p-3 text-xs">
                {o.paymentStatus === "paid" ? "Paid" : o.paymentStatus === "pending" ? "Awaiting payment" : (o.paymentStatus ?? "").replace("_", " ")}
                {o.paymentRef?.startsWith("pi_") && <a href={stripePaymentUrl(o.paymentRef)} target="_blank" rel="noopener noreferrer" className="mt-1 block font-semibold underline">View in Stripe</a>}
                {o.paymentFlag && <span className="mt-1 block max-w-[16rem] font-semibold text-[#7A2E2E]">⚠ {o.paymentFlag}</span>}
              </td>
              <td className="p-3">
                <Select
                  variant="compact"
                  label={`Status for ${o.id}`}
                  className="w-36"
                  buttonClassName={clsx("!rounded-full font-semibold", o.status === "Cancelled" ? "!border-[#B23A3A] text-[#7A2E2E]" : o.status === "Delivered" ? "!border-[#2F6B3A] text-[#2F6B3A]" : "!border-gold")}
                  value={o.status}
                  options={statusOptions(o.status)}
                  onChange={(v) => {
                    if (v === o.status) return;
                    const left = (o.totalMinor ?? 0) - (o.amountRefundedMinor ?? 0);
                    if (v === "Shipped") return setShipping(o);
                    if (v === "Cancelled" && isPaidState(o.paymentStatus) && !confirm(`Cancel order ${o.id} and refund ${formatMinor(left, o.currency)} to the customer? This can't be undone.`)) return;
                    void setStatus(o.id, v as OrderStatus);
                  }}
                />
                {o.tracking && <span className="mt-1 block text-xs">{o.tracking.carrier} {o.tracking.number}{o.tracking.url && <> · <a href={o.tracking.url} target="_blank" rel="noopener noreferrer" className="underline">track</a></>}</span>}
                <RefundButton o={o} />
                {o.paymentStatus && o.paymentStatus !== "pending" && o.paymentStatus !== "failed" && <OrderDocuments orderId={o.id} className="mr-3 mt-1 text-xs font-semibold underline" />}
                <OrderHistory id={o.id} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!orders.length && <p className="p-6 text-center text-muted">No orders match these filters.</p>}
      {shipping && <ShipDialog o={shipping} onClose={() => setShipping(null)} />}
    </div>
    </div>
  );
}

function CategoriesTab() {
  return <CategoriesManager />;
}

function ProductsTab() {
  const [adding, setAdding] = useState(false);
  return adding ? (
    <div>
      <button onClick={() => setAdding(false)} className="mb-4 text-sm font-semibold text-muted hover:text-ink">← Back to products</button>
      <AddBookForm />
    </div>
  ) : (
    <BooksTab onAdd={() => setAdding(true)} />
  );
}

type Tab =
  | "dashboard" | "orders" | "prebooks" | "payments" | "returns" | "products" | "categories" | "contents"
  | "shipping" | "customers" | "coupons" | "reviews" | "reports" | "enquiries" | "settings";

type IconC = (p: { size?: number }) => React.ReactElement;
const TABS: { key: Tab; label: string; hint: string; Icon: IconC }[] = [
  { key: "dashboard", label: "Dashboard", hint: "", Icon: Home },
  { key: "orders", label: "Orders", hint: "Track every order and update its status.", Icon: Cart },
  { key: "prebooks", label: "Pre-books", hint: "Pre-book requests from the Pre-Order page: featured books and general requests.", Icon: BookOpen },
  { key: "products", label: "Products", hint: "Edit prices, stock and details, or add a new book.", Icon: Box },
  { key: "categories", label: "Categories", hint: "Add, edit and remove the shelves your books sit on.", Icon: Tag },
  { key: "customers", label: "Customers", hint: "Everyone who has signed up or ordered.", Icon: Users },
  { key: "payments", label: "Payments", hint: "Payment status of every order. Revenue counts paid orders only.", Icon: Bank },
  { key: "returns", label: "Returns", hint: "Return requests from customers. Approve, reject or mark refunded.", Icon: Undo },
  { key: "reports", label: "Reports", hint: "Sales at a glance.", Icon: Chart },
  { key: "coupons", label: "Coupons", hint: "Discount codes customers can use at checkout.", Icon: Ticket },
  { key: "reviews", label: "Reviews", hint: "Reviews customers have written on book pages.", Icon: StarLine },
  { key: "enquiries", label: "Enquiries", hint: "Messages sent from the Contact page.", Icon: Mail },
  { key: "contents", label: "Contents", hint: "Text shown on the site: announcement bar and home page heading.", Icon: FileText },
  { key: "shipping", label: "Shipping", hint: "Delivery rates used at checkout.", Icon: Truck },
  { key: "settings", label: "Settings", hint: "Your admin login.", Icon: Gear },
];
const PERIODS: Period[] = ["Day", "Week", "Month", "Year"];

/** Closes a popover when clicking outside it or pressing Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open, close]);
  return ref;
}

const pop = "absolute right-0 top-[calc(100%+8px)] z-40 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-[18px] border border-ink/10 bg-white text-ink shadow-[0_20px_40px_-20px_rgba(43,27,20,.3)]";

function GlobalSearch({ go }: { go: (t: Tab) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const catalog = useCatalog();
  const orders = useData((s) => s.orders);
  const customers = useData((s) => s.customers);
  const t = q.trim().toLowerCase();
  const results = !t ? [] : [
    ...orders.filter((o) => `${o.id} ${o.address.name} ${o.email} ${o.address.phone}`.toLowerCase().includes(t)).slice(0, 4)
      .map((o) => ({ key: "o" + o.id, tag: "Order", title: `#${o.id}`, sub: `${o.address.name} · ${formatPrice(o.total)}`, tab: "orders" as Tab })),
    ...catalog.filter((b) => `${b.title} ${b.titleEn ?? ""} ${b.author} ${b.isbn}`.toLowerCase().includes(t)).slice(0, 4)
      .map((b) => ({ key: "b" + b.id, tag: "Book", title: b.titleEn ?? b.title, sub: b.author, tab: "products" as Tab })),
    ...customers.filter((c) => `${c.name} ${c.email}`.toLowerCase().includes(t)).slice(0, 3)
      .map((c) => ({ key: "c" + c.email, tag: "Customer", title: c.name, sub: c.email, tab: "customers" as Tab })),
  ];
  return (
    <div ref={ref} className="relative min-w-0 flex-1 sm:w-[260px] sm:flex-none">
      <label className="flex h-11 items-center gap-2 rounded-full bg-white px-4 focus-within:ring-2 focus-within:ring-ink/30">
        <Search size={18} />
        <span className="sr-only">Search orders, books and customers</span>
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search..."
          className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-ink/70"
        />
      </label>
      {open && t && (
        <div className={pop} role="listbox" aria-label="Search results">
          {results.length === 0 ? <p className="p-4 text-sm text-muted">Nothing matches “{q}”.</p> : (
            <ul className="max-h-80 overflow-y-auto py-1" data-lenis-prevent>
              {results.map((r) => (
                <li key={r.key}>
                  <button onClick={() => { go(r.tab); setOpen(false); setQ(""); }} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-cream focus-visible:bg-cream focus-visible:outline-none">
                    <span className="w-[70px] shrink-0 rounded-full bg-page/70 py-0.5 text-center text-[11px] font-semibold">{r.tag}</span>
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{r.title}</span><span className="block truncate text-xs text-muted">{r.sub}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Notifications({ go }: { go: (t: Tab) => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const orders = useData((s) => s.orders);
  const prebooks = useData((s) => s.prebookings);
  const enquiries = useData((s) => s.enquiries);
  const returns = useData((s) => s.returns);
  const pendingReviews = useData((s) => s.allReviews.filter((r) => r.status === "pending").length);
  const catalog = useCatalog();
  const low = catalog.filter((b) => b.status === "in_stock" && b.stock <= 10 && b.format !== "eBook");
  const items = [
    { n: orders.filter((o) => o.status === "Confirmed").length, text: "paid orders to pack", tab: "orders" as Tab },
    { n: orders.filter((o) => !!o.paymentFlag).length, text: "orders with a payment issue", tab: "orders" as Tab },
    { n: prebooks.filter((p) => p.status === "New").length, text: "new pre-book requests", tab: "prebooks" as Tab },
    { n: low.length, text: "books low on stock (10 or fewer)", tab: "products" as Tab },
    { n: returns.filter((r) => r.status === "Requested").length, text: "return requests", tab: "returns" as Tab },
    { n: enquiries.filter((e) => e.status === "New").length, text: "new enquiries", tab: "enquiries" as Tab },
    { n: pendingReviews, text: "reviews to approve", tab: "reviews" as Tab },
  ].filter((i) => i.n > 0);
  const total = items.reduce((s, i) => s + i.n, 0);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Notifications${total ? `, ${total} new` : ""}`} className="relative grid h-11 w-11 place-items-center rounded-full bg-white transition hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30">
        <Bell size={18} />
        {total > 0 && <span aria-hidden className="absolute right-3 top-2.5 h-2 w-2 rounded-full bg-[#D9534F] ring-2 ring-white" />}
      </button>
      {open && (
        <div className={pop}>
          <p className="border-b border-ink/10 px-4 py-3 text-sm font-semibold">Notifications</p>
          {items.length === 0 ? <p className="p-4 text-sm text-muted">You&apos;re all caught up.</p> : (
            <ul className="py-1">
              {items.map((i) => (
                <li key={i.text}>
                  <button onClick={() => { go(i.tab); setOpen(false); }} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-cream focus-visible:bg-cream focus-visible:outline-none">
                    <span className="grid h-7 min-w-[28px] place-items-center rounded-full bg-gold px-1.5 text-xs font-semibold text-ink">{i.n}</span>
                    <span>{i.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function ProfileMenu({ name, email, onLogout }: { name: string; email: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Account menu" className="grid h-11 w-11 place-items-center rounded-full bg-ink text-sm font-semibold text-cream ring-2 ring-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-ink/40">
        {name.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div className={clsx(pop, "!w-60")}>
          <div className="border-b border-ink/10 px-4 py-3"><p className="truncate text-sm font-semibold">{name}</p><p className="truncate text-xs text-muted">{email}</p></div>
          <Link href="/" className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-cream"><Globe size={16} /> View store</Link>
          <button onClick={onLogout} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-cream"><Logout size={16} /> Log out</button>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  const user = useData((s) => s.user);
  const loaded = useData((s) => s.privateLoaded);
  const loadPrivate = useData((s) => s.loadPrivate);
  const logout = useData((s) => s.logout);
  const orders = useData((s) => s.orders);
  const newEnquiries = useData((s) => s.enquiries.filter((e) => e.status === "New").length);
  const newPreBooks = useData((s) => s.prebookings.filter((p) => p.status === "New").length);
  const openReturns = useData((s) => s.returns.filter((r) => r.status === "Requested").length);
  const pendingReviews = useData((s) => s.allReviews.filter((r) => r.status === "pending").length);
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [help, setHelp] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [period, setPeriod] = useState<Period>("Month");

  useEffect(() => { if (user?.role !== "admin") router.replace("/login?next=/admin"); else loadPrivate(); }, [user, router, loadPrivate]);
  useEffect(() => { window.scrollTo(0, 0); setDrawer(false); }, [tab]);
  useEffect(() => {
    if (!drawer) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [drawer]);

  if (!loaded || user?.role !== "admin")
    return (
      <div className="min-h-screen bg-cream p-6 lg:pl-[260px]">
        <div className="h-10 w-48 animate-pulse rounded-full bg-white/80" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-[22px] bg-white/80" />)}</div>
        <div className="mt-5 h-72 animate-pulse rounded-[22px] bg-white/80" />
      </div>
    );

  const current = TABS.find((t) => t.key === tab)!;
  const badges: Partial<Record<Tab, number>> = { prebooks: newPreBooks, enquiries: newEnquiries, returns: openReturns, reviews: pendingReviews, orders: orders.filter((o) => o.status === "Confirmed" || !!o.paymentFlag).length };
  const signOut = async () => { await logout(); router.push("/login"); router.refresh(); };
  const go = (t: Tab) => setTab(t);
  const { cur } = ranges(period);

  const navItem = (key: Tab, label: string, Icon: IconC) => (
    <button
      key={key}
      onClick={() => go(key)}
      aria-current={tab === key ? "page" : undefined}
      className={clsx(
        "flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-[16px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30",
        tab === key ? "bg-page font-semibold text-ink" : "text-ink/80 hover:bg-cream hover:text-ink"
      )}
    >
      <Icon size={19} />
      <span className="flex-1 text-left">{label}</span>
      {!!badges[key] && <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-ink px-1.5 text-[10px] font-semibold text-cream">{badges[key]}</span>}
    </button>
  );

  const sidebar = (
    <div className="flex h-full flex-col px-4 py-6">
      <div className="flex items-center justify-between px-2">
        <button onClick={() => go("dashboard")} aria-label="Tales by Anju admin, dashboard">
          <Image src="/logo/tales-by-anju.png" alt="Tales by Anju" width={908} height={388} priority className="h-12 w-auto" />
        </button>
        <button onClick={() => setDrawer(false)} aria-label="Close menu" className="grid h-9 w-9 place-items-center rounded-full hover:bg-page lg:hidden"><Close size={18} /></button>
      </div>

      <nav aria-label="Admin sections" className="no-scrollbar mt-6 flex-1 space-y-0.5 overflow-y-auto" data-lenis-prevent>
        {TABS.filter((t) => t.key !== "settings").map((t) => navItem(t.key, t.label, t.Icon))}

        {/* promo card, like the "Upgrade to Pro" tile */}
        <div className="relative !mt-6 overflow-hidden rounded-[20px] bg-ink p-5 text-center text-cream">
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,.06)_35%,rgba(255,255,255,.06)_60%,transparent_60%)]" />
          <p className="relative font-semibold">New here?</p>
          <p className="relative mt-2 text-xs leading-relaxed text-cream/80">Watch the 2-minute video tour of every section.</p>
          <button onClick={() => setHelp(true)} className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2 text-sm font-semibold text-ink transition hover:bg-gold-light"><Play size={14} /> Watch</button>
        </div>
      </nav>

      <div className="mt-4 space-y-0.5 border-t border-ink/10 pt-4">
        {navItem("settings", "Settings", Gear)}
        <Link href="/" className="flex items-center gap-3.5 rounded-xl px-3 py-2.5 text-[16px] text-ink/80 hover:bg-cream hover:text-ink"><Globe size={19} /> View store</Link>
        <button onClick={signOut} className="flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-[16px] text-ink/80 hover:bg-cream hover:text-ink"><Logout size={19} /> Log out</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream font-sans text-ink">
      {/* sidebar: fixed on desktop, drawer on phones/tablets */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[250px] bg-white lg:block">{sidebar}</aside>
      <div className={clsx("fixed inset-0 z-50 lg:hidden", drawer ? "visible" : "invisible")} aria-hidden={!drawer}>
        <div onClick={() => setDrawer(false)} className={clsx("absolute inset-0 bg-black/40 transition-opacity", drawer ? "opacity-100" : "opacity-0")} />
        <aside role="dialog" aria-modal="true" aria-label="Admin menu" className={clsx("absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-white shadow-2xl transition-transform duration-300", drawer ? "translate-x-0" : "-translate-x-full")}>
          {sidebar}
        </aside>
      </div>

      <div className="min-w-0 px-4 py-5 sm:px-6 lg:ml-[250px] lg:px-8 lg:py-6">
        {/* top bar */}
        <header className="flex flex-wrap items-center gap-3">
          <button onClick={() => setDrawer(true)} aria-label="Open menu" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white lg:hidden"><Menu size={20} /></button>
          <h1 className="mr-auto text-[28px] font-normal tracking-tight sm:text-[32px]">{current.label}</h1>
          <div className="order-last flex w-full items-center gap-3 sm:order-none sm:w-auto">
            <GlobalSearch go={go} />
            <Notifications go={go} />
            <ProfileMenu name={user.name} email={user.email} onLogout={signOut} />
          </div>
        </header>

        {tab === "dashboard" ? (
          <>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 sm:gap-3">
              <div role="group" aria-label="Period" className="flex gap-1.5 sm:gap-2.5">
                {PERIODS.map((p) => (
                  <button key={p} onClick={() => setPeriod(p)} aria-pressed={period === p} className={clsx("rounded-full px-4 py-2 text-sm font-medium transition sm:px-5", period === p ? "bg-ink text-cream" : "bg-white text-ink hover:bg-cream")}>{p}</button>
                ))}
              </div>
              <span className="hidden items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium sm:inline-flex">
                <CalendarIcon size={16} /> {fmtDate(cur[0])} – {fmtDate(new Date(+cur[1] - DAY))}
              </span>
            </div>
            <div className="mt-5"><Overview go={go} period={period} /></div>
          </>
        ) : (
          <section className="mt-5 rounded-[22px] bg-white p-4 sm:p-6" aria-label={current.label}>
            <p className="border-b border-ink/10 pb-4 text-sm text-muted">{current.hint}</p>
            <div className="mt-5">
              {tab === "orders" && <OrdersTab />}
              {tab === "prebooks" && <PreBooksSection />}
              {tab === "payments" && <PaymentsSection />}
              {tab === "returns" && <ReturnsSection />}
              {tab === "products" && <ProductsTab />}
              {tab === "categories" && <CategoriesTab />}
              {tab === "contents" && <ContentsSection />}
              {tab === "shipping" && <ShippingSection />}
              {tab === "customers" && <CustomersSection />}
              {tab === "coupons" && <CouponsSection />}
              {tab === "reviews" && <ReviewsSection />}
              {tab === "reports" && <ReportsSection />}
              {tab === "enquiries" && <EnquiriesSection />}
              {tab === "settings" && <SettingsSection />}
            </div>
          </section>
        )}
      </div>
      <TutorialModal open={help} onClose={() => setHelp(false)} />
    </div>
  );
}
