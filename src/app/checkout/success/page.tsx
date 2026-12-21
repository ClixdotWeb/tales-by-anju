"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useData } from "@/lib/store";
import { formatPrice } from "@/lib/currency";
import type { Order } from "@/lib/types";
import { Check, Mail } from "@/components/Icons";

function Success() {
  const id = useSearchParams().get("id");
  const fetchOrder = useData((s) => s.fetchOrder);
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  useEffect(() => { if (id) fetchOrder(id).then(setOrder); else setOrder(null); }, [id, fetchOrder]);
  if (order === undefined) return <div className="skeleton mx-auto h-80 max-w-2xl" />;
  if (!order)
    return (
      <div className="text-center">
        <h1 className="text-3xl font-bold">Order not found</h1>
        <Link href="/account" className="btn-gold mt-6">View my orders</Link>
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
