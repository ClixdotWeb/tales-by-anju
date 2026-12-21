"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useShop } from "@/lib/store";
import { getOrder } from "@/lib/actions";
import { trackPurchaseOnce } from "@/lib/analytics";
import { formatPrice } from "@/lib/currency";
import type { Order } from "@/lib/types";
import { Check, Mail } from "@/components/Icons";

/**
 * Stripe sends the customer here after paying. This page never marks anything paid: it asks our server (which only
 * learns about payments from Stripe's signed webhook) every few seconds until the order shows as paid.
 */
function Success() {
  const id = useSearchParams().get("id");
  const clearCart = useShop((s) => s.clearCart);
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [waitedTooLong, setWaitedTooLong] = useState(false);
  useEffect(() => {
    if (!id) return setOrder(null);
    let stop = false, tries = 0;
    const poll = async () => {
      const r = await getOrder(id);
      if (stop) return;
      const o = r.ok ? r.data : null;
      setOrder(o);
      const settled = !o || o.paymentStatus === "paid" || o.status === "Cancelled" || o.paymentStatus === "failed";
      if (o?.paymentStatus === "paid") {
        clearCart();
        // Purchase from the confirmed (paid) order the server returned, once per order.
        trackPurchaseOnce(o.id, { currency: o.currency, value: (o.totalMinor ?? Math.round(o.total * 100)) / 100, items: o.items.map((i) => ({ id: i.id, name: i.title, price: i.price, qty: i.qty })) });
      }
      if (!settled) {
        tries++;
        if (tries > 40) setWaitedTooLong(true);
        else setTimeout(poll, tries < 10 ? 2000 : 5000);
      }
    };
    void poll();
    return () => { stop = true; };
  }, [id, clearCart]);
  if (order === undefined) return <div className="skeleton mx-auto h-80 max-w-2xl" />;
  if (!order)
    return (
      <div className="text-center">
        <h1 className="text-3xl font-bold">Order not found</h1>
        <Link href="/account" className="btn-gold mt-6">View my orders</Link>
      </div>
    );
  if (order.status === "Cancelled" || order.paymentStatus === "failed")
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <h1 className="text-3xl font-bold">Payment not completed</h1>
        <p className="mt-3 text-muted">Order {order.id} wasn&apos;t paid, so it has been cancelled and nothing was charged. Your cart is still here.</p>
        <Link href="/cart" className="btn-gold mt-6">Back to cart</Link>
      </div>
    );
  if (order.paymentStatus !== "paid")
    return (
      <div className="card mx-auto max-w-xl p-8 text-center" role="status" aria-live="polite">
        <h1 className="text-3xl font-bold">Processing your payment…</h1>
        <p className="mt-3 text-muted">
          {waitedTooLong
            ? "This is taking longer than usual. You don't need to pay again: we'll email you as soon as the payment is confirmed."
            : "Please wait a moment while we confirm your payment with our payment provider. Don't pay again."}
        </p>
        <p className="mt-4 font-mono text-lg font-bold">{order.id}</p>
      </div>
    );
  return (
    <div className="mx-auto max-w-2xl">
      <div className="text-center">
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-gold text-ink">
          <Check size={40} />
        </motion.span>
        <h1 className="mt-6 text-4xl font-bold">Thank you, {order.address.name.split(" ")[0]}!</h1>
        <p className="mt-2 text-muted">{order.paymentStatus === "paid" ? "Your order has been placed. We’re wrapping your books now." : "We’ve received your order. We’ll email you to confirm it and explain how to pay."}</p>
        <p className="mt-4 inline-block rounded-full bg-white px-5 py-2 font-mono text-lg font-bold shadow-sm ring-1 ring-ink/10">{order.id}</p>
      </div>

      <div className="card mt-8 p-6">
        <p className="flex items-start gap-3 text-sm"><Mail size={18} className="mt-0.5 shrink-0 text-gold-dark" /><span className="min-w-0">We emailed the details to <strong className="break-all">{order.email}</strong>.</span></p>
        <ul className="mt-5 divide-y divide-ink/10 text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between py-2"><span>{i.title} × {i.qty}</span><span>{formatPrice(i.price * i.qty)}</span></li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-ink/10 pt-3 text-sm">
          {order.discount > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{formatPrice(order.discount)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping ? formatPrice(order.shipping) : "Free"}</dd></div>
          <div className="flex justify-between text-lg font-bold"><dt>{order.paymentStatus === "paid" ? "Total paid" : "Total to pay"}</dt><dd>{formatPrice(order.total)}</dd></div>
        </dl>
        <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div><p className="label">Ship to</p><p>{order.address.name}<br />{order.address.line1}{order.address.line2 && `, ${order.address.line2}`}<br />{order.address.city}, {order.address.state} {order.address.postcode}<br />{order.address.country}</p></div>
          <div><p className="label">Delivery</p><p>{order.shippingMethod}</p><p className="label mt-3">Payment</p><p>{order.paymentMethod}</p></div>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/account" className="btn-outline">Track my order</Link>
        <Link href="/shop" className="btn-gold">Continue shopping</Link>
      </div>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <div className="container py-12 md:py-20">
      <Suspense><Success /></Suspense>
    </div>
  );
}
