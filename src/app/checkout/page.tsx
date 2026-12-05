"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { shippingMethods, useCartLines, useShop, useUI, useHydrated, useData } from "@/lib/store";
import { usePrice } from "@/lib/hooks";
import { Breadcrumbs, EmptyState } from "@/components/ui";
import CouponBox from "@/components/cart/CouponBox";
import Select from "@/components/Select";
import { Shield, ChevronLeft } from "@/components/Icons";
import type { Order } from "@/lib/types";

const COUNTRIES = ["India", "United Kingdom", "United States", "United Arab Emirates", "Canada", "Australia", "Other"];
const PAYMENTS = [
  { id: "razorpay", label: "Razorpay (UPI, cards, netbanking)", note: "Test mode" },
  { id: "card", label: "Credit / debit card", note: "Test mode" },
  { id: "upi", label: "UPI ID", note: "Test mode" },
  { id: "cod", label: "Cash on delivery", note: "India only" },
] as const;

type Form = {
  email: string; phone: string; name: string; line1: string; line2: string; city: string; state: string; postcode: string; country: string;
  card: string; expiry: string; cvc: string; upi: string; newsletter: boolean; save: boolean;
};

declare global {
  interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, cb: () => void) => void } }
}

function loadRazorpay() {
  return new Promise<boolean>((res) => {
    if (window.Razorpay) return res(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => res(true);
    s.onerror = () => res(false);
    document.body.appendChild(s);
  });
}

export default function CheckoutPage() {
  const hydrated = useHydrated((s) => s.hydrated);
  const { lines, subtotal, discount, freeShip } = useCartLines();
  const user = useData((s) => s.user);
  const shippingRates = useData((s) => s.shipping);
  const addresses = useShop((s) => s.addresses);
  const saveAddress = useShop((s) => s.saveAddress);
  const placeOrder = useData((s) => s.placeOrder);
  const clearCart = useShop((s) => s.clearCart);
  const note = useShop((s) => s.orderNote);
  const coupon = useShop((s) => s.coupon);
  const currency = useShop((s) => s.currency);
  const toast = useUI((s) => s.toast);
  const price = usePrice();
  const router = useRouter();
  const rzpKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

  const [f, setF] = useState<Form>({ email: "", phone: "", name: "", line1: "", line2: "", city: "", state: "", postcode: "", country: "India", card: "", expiry: "", cvc: "", upi: "", newsletter: true, save: true });
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [ship, setShip] = useState("std");
  const [pay, setPay] = useState<(typeof PAYMENTS)[number]["id"]>("card");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    const a = addresses[0];
    setF((s) => ({ ...s, email: s.email || user?.email || "", name: s.name || a?.name || user?.name || "", ...(a && !s.line1 ? { phone: a.phone, line1: a.line1, line2: a.line2 ?? "", city: a.city, state: a.state, postcode: a.postcode, country: a.country } : {}) }));
  }, [hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  const methods = useMemo(() => shippingMethods(f.country, subtotal - discount, shippingRates), [shippingRates, f.country, subtotal, discount]);
  const method = methods.find((m) => m.id === ship) ?? methods[0];
  const allDigital = lines.length > 0 && lines.every((l) => l.book.format === "eBook");
  const shipping = allDigital || freeShip ? 0 : method.price;
  const total = Math.max(0, subtotal - discount + shipping);

  useEffect(() => { if (pay === "cod" && f.country !== "India") setPay("card"); }, [f.country, pay]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  const validate = () => {
    const e: typeof errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = "Enter a valid email.";
    if (!/^\+?[\d\s-]{8,15}$/.test(f.phone)) e.phone = "Enter a valid phone number.";
    if (f.name.trim().length < 2) e.name = "Enter your full name.";
    if (!allDigital) {
      if (f.line1.trim().length < 4) e.line1 = "Enter your street address.";
      if (!f.city.trim()) e.city = "Enter your city.";
      if (!f.state.trim()) e.state = "Enter your state or county.";
      if (f.country === "India" ? !/^\d{6}$/.test(f.postcode) : f.postcode.trim().length < 3) e.postcode = f.country === "India" ? "Enter a 6-digit pincode." : "Enter your postcode.";
    }
    if (pay === "card") {
      if (f.card.replace(/\s/g, "").length < 15) e.card = "Enter a card number (test: 4111 1111 1111 1111).";
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(f.expiry)) e.expiry = "Use MM/YY.";
      if (!/^\d{3,4}$/.test(f.cvc)) e.cvc = "3–4 digits.";
    }
    if (pay === "upi" && !/^[\w.-]{2,}@[a-z]{2,}$/i.test(f.upi)) e.upi = "Enter a UPI ID like name@okbank.";
    setErrors(e);
    if (Object.keys(e).length) {
      const first = document.getElementById(`co-${Object.keys(e)[0]}`);
      first?.focus();
      toast("Please check the highlighted fields.", { tone: "error" });
    }
    return !Object.keys(e).length;
  };

  const finish = async (paymentMethod: string) => {
    const address = { name: f.name, phone: f.phone, line1: f.line1, line2: f.line2, city: f.city, state: f.state, postcode: f.postcode, country: f.country };
    if (f.save && user && !allDigital && !addresses.some((a) => a.line1 === f.line1 && a.postcode === f.postcode)) saveAddress(address);
    // The server re-checks prices, stock, coupon and shipping, and saves the order.
    const res = await placeOrder({
      email: f.email,
      items: lines.map((l) => ({ id: l.book.id, qty: l.qty })),
      coupon,
      country: f.country,
      shipMethod: method.id,
      paymentMethod,
      address,
      notes: note || undefined,
    });
    if (typeof res === "string") {
      setBusy(false);
      return toast(res, { tone: "error" });
    }
    const order: Order = res;
    // Mock confirmation email (logged by the API route; wire to Resend/SendGrid in production)
    fetch("/api/order-confirmation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order) }).catch(() => {});
    clearCart();
    router.push(`/checkout/success?id=${order.id}`);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    if (pay === "razorpay" && rzpKey) {
      const ok = await loadRazorpay();
      if (!ok || !window.Razorpay) { setBusy(false); return toast("Couldn't load Razorpay. Please try another method.", { tone: "error" }); }
      const rzp = new window.Razorpay({
        key: rzpKey, // TEST key only (rzp_test_...)
        amount: total * 100,
        currency: "INR",
        name: "Tales by Anju",
        description: `${lines.length} book(s)`,
        prefill: { name: f.name, email: f.email, contact: f.phone },
        theme: { color: "#D4A24C" },
        handler: () => finish("Razorpay (test)"),
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.on("payment.failed", () => { setBusy(false); toast("Payment failed. No money was taken.", { tone: "error" }); });
      rzp.open();
      return;
    }
    // Simulated gateway round-trip for card / UPI / mock Razorpay / COD
    await new Promise((r) => setTimeout(r, 1200));
    finish({ card: "Card (test)", upi: `UPI (test) ${f.upi}`, razorpay: "Razorpay (mock)", cod: "Cash on delivery" }[pay]);
  };

  if (!hydrated) return <div className="container py-16"><div className="skeleton h-96" /></div>;
  if (!lines.length)
    return <div className="container py-16"><EmptyState title="Nothing to check out yet" text="Add a book or two to your cart first." cta={{ href: "/shop", label: "Browse books" }} /></div>;

  const field = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className={props.className}>
      <label htmlFor={`co-${k}`} className="label">{label}</label>
      <input id={`co-${k}`} value={f[k] as string} onChange={set(k)} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `co-${k}-err` : undefined} {...props} className={clsx("input", errors[k] && "border-[#B23A3A] ring-2 ring-[#B23A3A]/20")} />
      {errors[k] && <p id={`co-${k}-err`} className="mt-1 text-xs text-[#7A2E2E]">{errors[k]}</p>}
    </div>
  );

  return (
    <div className="container py-8 md:py-12">
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/cart", label: "Cart" }, { label: "Checkout" }]} />
      <h1 className="mt-4 text-4xl font-bold">Checkout</h1>
      <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold"><Shield size={14} /> Test mode: no real payment is taken</p>

      <form onSubmit={submit} noValidate className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0 space-y-8">
          <section className="card p-6" aria-labelledby="c1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="c1" className="whitespace-nowrap text-xl font-bold">1. Contact</h2>
              {!user && <Link href="/login?next=/checkout" className="text-sm text-muted hover:text-ink">Have an account? <span className="font-semibold text-ink underline">Log in</span></Link>}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {field("email", "Email", { type: "email", autoComplete: "email" })}
              {field("phone", "Phone", { type: "tel", autoComplete: "tel", placeholder: "+91 98xxxxxx" })}
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.newsletter} onChange={set("newsletter")} className="accent-[#A87A2A]" /> Email me about new arrivals and offers</label>
          </section>

          <section className="card p-6" aria-labelledby="c2">
            <h2 id="c2" className="text-xl font-bold">2. {allDigital ? "Billing details" : "Shipping address"}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {field("name", "Full name", { autoComplete: "name", className: "sm:col-span-2" })}
              {!allDigital && (
                <>
                  <div className="sm:col-span-2">
                    <label htmlFor="co-country" className="label">Country</label>
                    <Select id="co-country" value={f.country} options={COUNTRIES} onChange={(country) => setF((s) => ({ ...s, country }))} />
                  </div>
                  {field("line1", "Address", { autoComplete: "address-line1", className: "sm:col-span-2" })}
                  {field("line2", "Apartment, landmark (optional)", { autoComplete: "address-line2", className: "sm:col-span-2" })}
                  {field("city", "City", { autoComplete: "address-level2" })}
                  {field("state", f.country === "United Kingdom" ? "County" : "State", { autoComplete: "address-level1" })}
                  {field("postcode", f.country === "India" ? "Pincode" : "Postcode / ZIP", { autoComplete: "postal-code", inputMode: f.country === "India" ? "numeric" : "text" })}
                </>
              )}
            </div>
            {user && !allDigital && <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.save} onChange={set("save")} className="accent-[#A87A2A]" /> Save this address to my account</label>}
          </section>

          {!allDigital && (
            <section className="card p-6" aria-labelledby="c3">
              <h2 id="c3" className="text-xl font-bold">3. Shipping method</h2>
              <div className="mt-4 space-y-3" role="radiogroup" aria-labelledby="c3">
                {methods.map((m) => (
                  <label key={m.id} className={clsx("flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition sm:gap-4 sm:p-4", ship === m.id ? "border-gold bg-gold/10" : "border-ink/10 hover:border-ink/30")}>
                    <input type="radio" name="ship" checked={ship === m.id} onChange={() => setShip(m.id)} className="accent-[#A87A2A]" />
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-snug sm:text-base">{m.label}</span><span className="text-xs text-muted">{m.eta}</span></span>
                    <span className="shrink-0 font-semibold">{freeShip || m.price === 0 ? "Free" : price(m.price)}</span>
                  </label>
                ))}
              </div>
            </section>
          )}

          <section className="card p-6" aria-labelledby="c4">
            <h2 id="c4" className="text-xl font-bold">{allDigital ? "3" : "4"}. Payment</h2>
            <div className="mt-4 space-y-3" role="radiogroup" aria-labelledby="c4">
              {PAYMENTS.filter((p) => p.id !== "cod" || (f.country === "India" && !allDigital)).map((p) => (
                <div key={p.id} className={clsx("rounded-2xl border transition", pay === p.id ? "border-gold bg-gold/10" : "border-ink/10")}>
                  <label className="flex cursor-pointer items-center gap-3 p-3.5 sm:gap-4 sm:p-4">
                    <input type="radio" name="pay" checked={pay === p.id} onChange={() => setPay(p.id)} className="accent-[#A87A2A]" />
                    <span className="min-w-0 flex-1 text-sm font-semibold leading-snug sm:text-base">{p.label}</span>
                    <span className="chip shrink-0 whitespace-nowrap px-2 py-0.5 text-[10px]">{p.note}</span>
                  </label>
                  {pay === "card" && p.id === "card" && (
                    <div className="grid grid-cols-2 gap-3 px-3.5 pb-4 sm:grid-cols-[2fr_1fr_1fr] sm:px-4">
                      {field("card", "Card number", { inputMode: "numeric", autoComplete: "cc-number", placeholder: "4111 1111 1111 1111", className: "col-span-2 sm:col-span-1" })}
                      {field("expiry", "Expiry", { placeholder: "MM/YY", autoComplete: "cc-exp" })}
                      {field("cvc", "CVC", { inputMode: "numeric", autoComplete: "cc-csc", placeholder: "123" })}
                    </div>
                  )}
                  {pay === "upi" && p.id === "upi" && <div className="px-4 pb-4">{field("upi", "UPI ID", { placeholder: "yourname@okbank" })}</div>}
                  {pay === "razorpay" && p.id === "razorpay" && (
                    <p className="px-4 pb-4 text-xs text-muted">
                      {rzpKey ? "You'll be taken to Razorpay's test checkout. Use test UPI success@razorpay." : "No Razorpay test key is configured (NEXT_PUBLIC_RAZORPAY_KEY_ID), so this payment is simulated."}
                    </p>
                  )}
                  {pay === "cod" && p.id === "cod" && <p className="px-4 pb-4 text-xs text-muted">Pay in cash or by UPI when your books arrive.</p>}
                </div>
              ))}
            </div>
          </section>
          <Link href="/cart" className="inline-flex items-center gap-1 text-sm font-semibold hover:text-gold-dark"><ChevronLeft size={16} /> Back to cart</Link>
        </div>

        <aside className="card h-fit min-w-0 p-6 lg:sticky lg:top-24" aria-label="Order summary">
          <h2 className="text-xl font-bold">Order summary</h2>
          <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1" data-lenis-prevent>
            {lines.map(({ book, qty }) => (
              <li key={book.id} className="flex items-center gap-3">
                <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded shadow-book">
                  <Image src={book.cover} alt="" fill sizes="44px" className="object-cover" />
                  <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] font-bold text-cream">{qty}</span>
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">{book.titleEn ?? book.title}</span>
                <span className="text-sm font-semibold">{price(book.price * qty)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5"><CouponBox /></div>
          <dl className="mt-5 space-y-2 border-t border-ink/10 pt-4 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{price(subtotal)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-[#2F6B3A]"><dt>Discount</dt><dd>−{price(discount)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{shipping === 0 ? "Free" : price(shipping)}</dd></div>
            <div className="flex justify-between border-t border-ink/10 pt-3 text-lg font-bold"><dt>Total</dt><dd className="font-serif">{price(total)}</dd></div>
          </dl>
          {currency !== "INR" && <p className="mt-2 text-xs text-muted">You&apos;ll be charged ₹{total.toLocaleString("en-IN")} INR. {currency} amounts are estimates.</p>}
          <button disabled={busy} className="btn-gold mt-6 w-full py-3.5 text-base">
            {busy ? "Processing…" : pay === "cod" ? "Place order" : `Pay ${price(total)}`}
          </button>
          <p className="mt-3 text-center text-xs text-muted">By placing your order you agree to our <Link href="/policies/terms" className="underline">terms</Link>.</p>
        </aside>
      </form>
    </div>
  );
}
