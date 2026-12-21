"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { CHECKOUT_COUNTRIES, bookWeight, shippingAfterCoupon } from "@/lib/shop";
import { shippingMethods, useCartLines, useShop, useUI, useHydrated, useData } from "@/lib/store";
import { usePrice } from "@/lib/hooks";
import { shopCurrency } from "@/lib/currency";
import { track } from "@/lib/analytics";
import { Breadcrumbs, EmptyState, TaxNote } from "@/components/ui";
import CouponBox from "@/components/cart/CouponBox";
import Select from "@/components/Select";
import { Shield, ChevronLeft } from "@/components/Icons";
import type { Order } from "@/lib/types";

const COUNTRIES = CHECKOUT_COUNTRIES;

type Form = {
  email: string; phone: string; name: string; line1: string; line2: string; city: string; state: string; postcode: string; country: string;
  newsletter: boolean; save: boolean;
};

export default function CheckoutPage() {
  const hydrated = useHydrated((s) => s.hydrated);
  const { lines, subtotal, discount, coupon } = useCartLines();
  const user = useData((s) => s.user);
  const shippingRates = useData((s) => s.shipping);
  const addresses = useData((s) => s.addresses);
  const saveAddress = useData((s) => s.saveAddress);
  const privateLoaded = useData((s) => s.privateLoaded);
  const loadPrivate = useData((s) => s.loadPrivate);
  useEffect(() => { if (user && !privateLoaded) void loadPrivate(); }, [user, privateLoaded, loadPrivate]);
  const placeOrder = useData((s) => s.placeOrder);
  const clearCart = useShop((s) => s.clearCart);
  const note = useShop((s) => s.orderNote);
  const toast = useUI((s) => s.toast);
  const price = usePrice();
  const router = useRouter();

  const [f, setF] = useState<Form>({ email: "", phone: "", name: "", line1: "", line2: "", city: "", state: "", postcode: "", country: "India", newsletter: false, save: true });
  const requestId = useRef(typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); // one per checkout, so a double submit can't make two orders
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [ship, setShip] = useState("std");
  const [busy, setBusy] = useState(false);

  // Prefill from the account (first saved address) once it has loaded; never overwrite what the customer typed.
  useEffect(() => {
    if (!hydrated) return;
    const a = addresses[0];
    setF((s) => ({ ...s, email: s.email || user?.email || "", name: s.name || a?.name || user?.name || "", ...(a && !s.line1 ? { phone: a.phone, line1: a.line1, line2: a.line2 ?? "", city: a.city, state: a.state, postcode: a.postcode, country: a.country } : {}) }));
  }, [hydrated, addresses]); // eslint-disable-line react-hooks/exhaustive-deps

  const began = useRef(false);
  useEffect(() => {
    if (!hydrated || began.current || !lines.length) return;
    began.current = true;
    track("begin_checkout", { currency: shopCurrency(), value: subtotal - discount, items: lines.map((l) => ({ id: l.book.id, name: l.book.titleEn ?? l.book.title, price: l.book.price, qty: l.qty })) });
  }, [hydrated, lines.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const grams = lines.reduce((g, l) => g + bookWeight(l.book) * l.qty, 0);
  const methods = useMemo(() => shippingMethods(f.country, subtotal - discount, shippingRates, grams), [shippingRates, f.country, subtotal, discount, grams]);
  const method = methods.find((m) => m.id === ship) ?? methods[0];
  const allDigital = lines.length > 0 && lines.every((l) => l.book.format === "eBook");
  const shipping = allDigital ? 0 : shippingAfterCoupon(coupon, f.country, method.id, method.price);
  const total = Math.max(0, subtotal - discount + shipping);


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
    setErrors(e);
    if (Object.keys(e).length) {
      const first = document.getElementById(`co-${Object.keys(e)[0]}`);
      first?.focus();
      toast("Please check the highlighted fields.", { tone: "error" });
    }
    return !Object.keys(e).length;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    const address = { name: f.name, phone: f.phone, line1: f.line1, line2: f.line2, city: f.city, state: f.state, postcode: f.postcode, country: f.country };
    if (f.save && user && !allDigital && !addresses.some((a) => a.line1 === f.line1 && a.postcode === f.postcode)) void saveAddress(address);
    // The server re-checks prices, stock, coupon and shipping, and saves the order.
    const res = await placeOrder({
      email: f.email,
      items: lines.map((l) => ({ id: l.book.id, qty: l.qty })),
      coupon: coupon?.code ?? null,
      country: f.country,
      shipMethod: method.id,
      address,
      notes: note || undefined,
      requestId: requestId.current,
      newsletter: f.newsletter,
    });
    if (typeof res === "string") {
      setBusy(false);
      return toast(res, { tone: "error" });
    }
    // Off to Stripe's secure payment page. The cart is kept until the payment is confirmed.
    window.location.assign(res.checkoutUrl);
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
      <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold"><Shield size={14} /> Secure payment by Stripe</p>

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

          <section className="card p-6" aria-labelledby="c4">
            <h2 id="c4" className="text-xl font-bold">3. Payment</h2>
            <p className="mt-3 text-sm text-muted">
              You&apos;ll pay on Stripe&apos;s secure page: cards, Apple Pay, Google Pay and other local methods. We never see your card details.
            </p>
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
          <p className="mt-2 text-xs text-muted"><TaxNote /> Prices are in {shopCurrency()}. On the secure payment page you may be offered your own currency.</p>
          <button disabled={busy} className="btn-gold mt-6 w-full py-3.5 text-base">
            {busy ? "Opening secure payment…" : `Continue to payment · ${price(total)}`}
          </button>
          <p className="mt-3 text-center text-xs text-muted">By placing your order you agree to our <Link href="/policies/terms" className="underline">terms</Link>.</p>
        </aside>
      </form>
    </div>
  );
}
