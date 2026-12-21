"use client";

import VerifyBanner from "@/components/VerifyBanner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { useShop, useHydrated, useUI, useData } from "@/lib/store";
import { formatMinor, formatPrice } from "@/lib/currency";
import { cancelMyOrder, deleteMyAccount } from "@/lib/actions";
import OrderDocuments from "@/components/OrderDocuments";
import { shrinkPhoto } from "@/lib/photos";
import { CUSTOMER_CANCELLABLE, MAX_RETURN_PHOTOS, returnDeadline } from "@/lib/shop";
import type { Address, Order, OrderStatus } from "@/lib/types";
import { EmptyState, PageHero } from "@/components/ui";
import { Check, Pin, Trash } from "@/components/Icons";

const STEPS: OrderStatus[] = ["Confirmed", "Packed", "Shipped", "Out for delivery", "Delivered"];

function Tracker({ status }: { status: OrderStatus }) {
  if (status === "Cancelled") return <p className="text-sm font-semibold text-[#7A2E2E]">This order was cancelled.</p>;
  if (status === "Placed") return <p className="text-sm font-semibold text-gold-dark">Waiting for payment.</p>;
  if (status === "Delivery failed") return <p className="text-sm font-semibold text-[#7A2E2E]">The courier couldn&apos;t deliver this parcel. They usually try again; contact us if anything needs changing.</p>;
  if (status === "Returned to origin") return <p className="text-sm font-semibold text-[#7A2E2E]">This parcel came back to us. We&apos;ll be in touch about resending or refunding it.</p>;
  const idx = STEPS.indexOf(status);
  return (
    <ol className="flex items-center" aria-label={`Order status: ${status}`}>
      {STEPS.map((s, i) => (
        <li key={s} className="flex flex-1 items-center last:flex-none">
          <span className="flex flex-col items-center gap-1">
            <span className={clsx("grid h-7 w-7 place-items-center rounded-full text-xs font-bold", i <= idx ? "bg-gold text-ink" : "bg-page text-muted")}>{i <= idx ? <Check size={14} /> : i + 1}</span>
            <span className={clsx("text-[11px]", i <= idx ? "font-semibold" : "text-muted")}>{s}</span>
          </span>
          {i < STEPS.length - 1 && <span className={clsx("mx-1 mb-5 h-0.5 flex-1", i < idx ? "bg-gold" : "bg-page")} />}
        </li>
      ))}
    </ol>
  );
}

/** Until an order is packed the customer can cancel it; a paid order is refunded in full. */
function CancelBox({ o }: { o: Order }) {
  const loadPrivate = useData((s) => s.loadPrivate);
  const toast = useUI((s) => s.toast);
  const [busy, setBusy] = useState(false);
  if (!(CUSTOMER_CANCELLABLE as readonly string[]).includes(o.status)) return null;
  const paid = o.paymentStatus === "paid";
  const go = async () => {
    if (!confirm(paid ? `Cancel order ${o.id}? We'll refund ${formatPrice(o.total)} to your original payment method.` : `Cancel order ${o.id}?`)) return;
    setBusy(true);
    const r = await cancelMyOrder(o.id);
    setBusy(false);
    if (!r.ok) return toast(r.error, { tone: "error" });
    toast(paid ? "Order cancelled. Your refund is on its way." : "Order cancelled.");
    void loadPrivate();
  };
  return <button onClick={go} disabled={busy} className="mt-3 mr-4 text-sm font-semibold text-[#7A2E2E] underline">{busy ? "Cancelling…" : "Cancel order"}</button>;
}

const RETURN_STEP_TEXT: Record<string, string> = {
  Requested: "We're reviewing your request.",
  Approved: "Approved: we'll email you how to send the books back.",
  Rejected: "We couldn't accept this return. Reply to our email if you'd like us to look again.",
  Received: "Your books are back with us; your refund is on its way.",
  Refunded: "Refunded to your original payment method.",
};

function ReturnBox({ o }: { o: Order }) {
  const existing = useData((s) => s.returns.find((r) => r.orderId === o.id));
  const requestReturn = useData((s) => s.requestReturn);
  const windowDays = useData((s) => s.returnWindowDays);
  const toast = useUI((s) => s.toast);
  const [show, setShow] = useState(false);
  const [reason, setReason] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  if (existing)
    return (
      <div className="mt-3 rounded-xl bg-page px-3 py-2 text-sm">
        Return {existing.id}: <strong>{existing.status}</strong>
        {existing.refundMinor ? <> · {formatMinor(existing.refundMinor, o.currency)}</> : null}
        <span className="block text-xs text-muted">{RETURN_STEP_TEXT[existing.status]}</span>
      </div>
    );
  if (o.status !== "Delivered") return null;
  const deadline = returnDeadline({ deliveredAt: o.deliveredAt ?? null, createdAt: o.createdAt }, windowDays);
  if (Date.now() > deadline.getTime()) return <p className="mt-3 text-xs text-muted">The {windowDays}-day return window for this order has closed.</p>;
  if (!show) return <button onClick={() => setShow(true)} className="mt-3 text-sm font-semibold text-gold-dark underline">Request a return <span className="font-normal text-muted">(until {deadline.toLocaleDateString()})</span></button>;
  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    try {
      const next = [...photos];
      for (const f of Array.from(files).slice(0, MAX_RETURN_PHOTOS - photos.length)) next.push(await shrinkPhoto(f));
      setPhotos(next);
    } catch (e) {
      toast((e as Error).message, { tone: "error" });
    }
  };
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (reason.trim().length < 5) return toast("Please tell us why you're returning it.", { tone: "error" });
        setBusy(true);
        const ok = await requestReturn(o.id, reason.trim(), photos);
        setBusy(false);
        if (ok) toast("Return requested. We'll get back to you within 2 working days.");
      }}
    >
      <label htmlFor={`ret-${o.id}`} className="label">Why are you returning this order?</label>
      <textarea id={`ret-${o.id}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="input" placeholder="e.g. The book arrived damaged" />
      <label htmlFor={`retp-${o.id}`} className="label">Photos (optional, up to {MAX_RETURN_PHOTOS})</label>
      <input id={`retp-${o.id}`} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={photos.length >= MAX_RETURN_PHOTOS} onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} className="text-sm" />
      {photos.length > 0 && (
        <div className="flex gap-2">
          {photos.map((p, i) => (
            <span key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt={`Photo ${i + 1}`} className="h-16 w-16 rounded-lg object-cover" />
              <button type="button" onClick={() => setPhotos(photos.filter((_, k) => k !== i))} className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] text-cream" aria-label={`Remove photo ${i + 1}`}>×</button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2"><button disabled={busy} className="btn-gold btn-sm">{busy ? "Sending…" : "Send request"}</button><button type="button" onClick={() => setShow(false)} className="btn-ghost btn-sm">Cancel</button></div>
    </form>
  );
}

function OrderCard({ o }: { o: Order }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono font-bold">{o.id}</p>
          <p className="text-xs text-muted">{new Date(o.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} · {o.items.reduce((s, i) => s + i.qty, 0)} items</p>
        </div>
        <span className="font-serif text-lg font-bold">{formatPrice(o.total)}</span>
      </div>
      <div className="mt-5"><Tracker status={o.status} /></div>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="mt-4 text-sm font-semibold underline">{open ? "Hide details" : "View details"}</button>
      {(o.paymentStatus === "paid" || o.paymentStatus === "partially_refunded" || o.paymentStatus === "refunded") && <div className="mt-3"><OrderDocuments orderId={o.id} /></div>}
      {o.tracking && (
        <p className="mt-3 text-sm">Shipped with <strong>{o.tracking.carrier}</strong>{o.tracking.number && <> · tracking <span className="font-mono">{o.tracking.number}</span></>}
          {o.tracking.url && <> · <a href={o.tracking.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Track parcel</a></>}</p>
      )}
      <CancelBox o={o} />
      <ReturnBox o={o} />
      {open && (
        <div className="mt-3 grid gap-4 border-t border-ink/10 pt-3 text-sm sm:grid-cols-2">
          <ul>{o.items.map((i) => <li key={i.id}>{i.title} × {i.qty}</li>)}</ul>
          <p className="text-muted">{o.shippingMethod}<br />{o.paymentMethod}<br />{o.address.city}, {o.address.country}</p>
        </div>
      )}
    </li>
  );
}

const EMPTY: Omit<Address, "id"> = { name: "", phone: "", line1: "", line2: "", city: "", state: "", postcode: "", country: "India" };

type Tab = "orders" | "addresses" | "privacy";

/** "Delete my account": password + typed confirmation. */
function DeleteAccount() {
  const router = useRouter();
  const toast = useUI((s) => s.toast);
  const [pw, setPw] = useState("");
  const [sure, setSure] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <section className="card p-6" aria-labelledby="del-h">
      <h2 id="del-h" className="text-2xl font-bold">Delete my account</h2>
      <p className="mt-2 text-sm text-muted">
        This deletes your account, saved addresses, cart and newsletter sign-up. Your past orders stay in our records without your name,
        email, phone or address. Invoices already issued are kept, because we&apos;re required to keep tax records. Your reviews stay, signed
        &quot;Former customer&quot;. This can&apos;t be undone.
      </p>
      <form
        className="mt-4 grid gap-3 sm:max-w-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (sure.trim().toUpperCase() !== "DELETE") return setErr("Type DELETE to confirm.");
          setBusy(true);
          const r = await deleteMyAccount({ password: pw });
          setBusy(false);
          if (!r.ok) return setErr(r.error);
          toast("Your account has been deleted.");
          router.push("/");
          router.refresh();
        }}
      >
        <div><label htmlFor="del-pw" className="label">Your password</label><input id="del-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className="input" /></div>
        <div><label htmlFor="del-ok" className="label">Type DELETE to confirm</label><input id="del-ok" value={sure} onChange={(e) => setSure(e.target.value)} className="input" /></div>
        {err && <p role="alert" className="text-sm text-[#7A2E2E]">{err}</p>}
        <button disabled={busy} className="btn w-fit bg-[#7A2E2E] text-white">{busy ? "Deleting…" : "Delete my account"}</button>
      </form>
    </section>
  );
}

function Addresses() {
  // Saved in the account (server), so they're there on every device.
  const addresses = useData((s) => s.addresses);
  const save = useData((s) => s.saveAddress);
  const del = useData((s) => s.deleteAddress);
  const [edit, setEdit] = useState<(Omit<Address, "id"> & { id?: string }) | null>(null);
  const [err, setErr] = useState("");

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        {addresses.map((a) => (
          <div key={a.id} className="card p-5 text-sm">
            <p className="flex items-center gap-2 font-semibold"><Pin size={16} className="text-gold-dark" /> {a.name}</p>
            <p className="mt-2 text-ink/80">{a.line1}{a.line2 && `, ${a.line2}`}<br />{a.city}, {a.state} {a.postcode}<br />{a.country} · {a.phone}</p>
            <div className="mt-3 flex gap-3">
              <button onClick={() => setEdit(a)} className="font-semibold underline">Edit</button>
              <button onClick={() => del(a.id)} className="inline-flex items-center gap-1 text-[#7A2E2E]"><Trash size={14} /> Delete</button>
            </div>
          </div>
        ))}
        {!edit && <button onClick={() => setEdit(EMPTY)} className="grid min-h-[140px] place-items-center rounded-3xl border-2 border-dashed border-ink/15 text-sm font-semibold hover:border-gold">+ Add a new address</button>}
      </div>
      {edit && (
        <form
          className="card mt-6 grid gap-4 p-6 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!edit.name || !edit.line1 || !edit.city || !edit.postcode || !edit.phone) return setErr("Please fill in name, phone, address, city and postcode.");
            void save(edit).then((ok) => { if (ok) { setEdit(null); setErr(""); } });
          }}
        >
          <h3 className="text-xl font-bold sm:col-span-2">{edit.id ? "Edit address" : "New address"}</h3>
          {(["name", "phone", "line1", "line2", "city", "state", "postcode", "country"] as const).map((k) => (
            <div key={k} className={k === "line1" || k === "line2" ? "sm:col-span-2" : ""}>
              <label htmlFor={`ad-${k}`} className="label">{{ name: "Full name", phone: "Phone", line1: "Address", line2: "Apartment / landmark", city: "City", state: "State", postcode: "Postcode", country: "Country" }[k]}</label>
              <input id={`ad-${k}`} value={edit[k] ?? ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} className="input" />
            </div>
          ))}
          {err && <p role="alert" className="text-sm text-[#7A2E2E] sm:col-span-2">{err}</p>}
          <div className="flex gap-3 sm:col-span-2"><button className="btn-gold">Save address</button><button type="button" onClick={() => setEdit(null)} className="btn-ghost">Cancel</button></div>
        </form>
      )}
    </div>
  );
}

export default function AccountPage() {
  const hydrated = useHydrated((s) => s.hydrated);
  const user = useData((s) => s.user);
  const logout = useData((s) => s.logout);
  const orders = useData((s) => s.orders);
  const wish = useShop((s) => s.wishlist.length);
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("orders");
  const [trackId, setTrackId] = useState("");
  const [tracked, setTracked] = useState<Order | null | undefined>(undefined);
  const loadPrivate = useData((s) => s.loadPrivate);
  const fetchOrder = useData((s) => s.fetchOrder);

  useEffect(() => { if (hydrated && !user) router.replace("/login?next=/account"); }, [hydrated, user, router]);
  useEffect(() => { if (user) loadPrivate(); }, [user, loadPrivate]);
  if (!hydrated || !user) return <div className="container py-16"><div className="skeleton h-80" /></div>;

  const mine = orders.filter((o) => o.email === user.email || user.role === "admin");

  return (
    <>
      <PageHero title={`Hello, ${user.name.split(" ")[0]}`} eyebrow="My account" crumbs={[{ label: "Account" }]}>{user.email}</PageHero>
      <VerifyBanner />
      <div className="container grid gap-8 py-10 lg:grid-cols-[240px_1fr]">
        <nav aria-label="Account" className="flex gap-2 lg:flex-col">
          {(([["orders", `Orders (${mine.length})`], ["addresses", "Addresses"]] as [Tab, string][]).concat(user.role === "admin" ? [] : [["privacy", "Privacy & account"]])).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} aria-current={tab === k} className={clsx("rounded-full px-4 py-2.5 text-left text-sm font-semibold", tab === k ? "bg-gold" : "hover:bg-page")}>{l}</button>
          ))}
          <Link href="/wishlist" className="rounded-full px-4 py-2.5 text-sm font-semibold hover:bg-page">Wishlist ({wish})</Link>
          {user.role === "admin" && <Link href="/admin" className="rounded-full px-4 py-2.5 text-sm font-semibold hover:bg-page">Admin dashboard</Link>}
          <button onClick={async () => { await logout(); router.push("/"); router.refresh(); }} className="rounded-full px-4 py-2.5 text-left text-sm font-semibold text-[#7A2E2E] hover:bg-page">Log out</button>
        </nav>
        <div>
          {tab === "orders" ? (
            <>
              <form onSubmit={async (e) => { e.preventDefault(); setTracked(await fetchOrder(trackId.trim().toUpperCase())); }} className="card mb-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
                <div className="flex-1"><label htmlFor="track" className="label">Track an order</label><input id="track" value={trackId} onChange={(e) => setTrackId(e.target.value)} placeholder="Order ID, e.g. TBA-AB12C34" className="input" /></div>
                <button className="btn-ink">Track</button>
              </form>
              {tracked === null && <p className="mb-6 text-sm text-[#7A2E2E]">No order found with that ID.</p>}
              {tracked && <ul className="mb-8"><OrderCard o={tracked} /></ul>}
              {mine.length === 0 ? <EmptyState title="No orders yet" text="When you place an order it will appear here." cta={{ href: "/shop", label: "Start shopping" }} /> : (
                <ul className="space-y-4">{mine.map((o) => <OrderCard key={o.id} o={o} />)}</ul>
              )}
            </>
          ) : tab === "addresses" ? <Addresses /> : <DeleteAccount />}
        </div>
      </div>
    </>
  );
}
