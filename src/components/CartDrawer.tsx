"use client";

import Link from "next/link";
import Image from "next/image";
import { useCartLines, useShop, useUI, useData } from "@/lib/store";
import { usePrice } from "@/lib/hooks";
import { site } from "@/lib/site";
import Overlay from "./Overlay";
import { QtyStepper } from "./ui";
import { Trash, Truck } from "./Icons";
import { SHIPPING_ZONES, ZONE_NAMES, normalizeShipping } from "@/lib/shop";

export function FreeShippingBar({ subtotal }: { subtotal: number }) {
  const price = usePrice();
  const rates = useData((s) => s.shipping);
  // The first zone with free standard shipping (usually India); no bar when no zone has it.
  const zone = SHIPPING_ZONES.find((z) => normalizeShipping(rates)[z].std.freeOver !== null);
  if (!zone) return null;
  const threshold = normalizeShipping(rates)[zone].std.freeOver!;
  const where = ZONE_NAMES[zone];
  const left = threshold - subtotal;
  const pct = Math.min(100, (subtotal / threshold) * 100);
  return (
    <div className="rounded-2xl bg-page p-3">
      <p className="flex items-center gap-2 text-sm">
        <Truck size={18} className="text-gold-dark" />
        {left > 0 ? (
          <span>Add <strong>{price(left)}</strong> more for <strong>free standard shipping</strong> in {where}</span>
        ) : (
          <span><strong>You&apos;ve unlocked free standard shipping</strong> in {where} 🎉</span>
        )}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to free shipping">
        <div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function CartDrawer() {
  const open = useUI((s) => s.cartOpen);
  const setOpen = useUI((s) => s.setCartOpen);
  const { lines, subtotal, count } = useCartLines();
  const setQty = useShop((s) => s.setQty);
  const remove = useShop((s) => s.removeFromCart);
  const price = usePrice();
  const close = () => setOpen(false);

  return (
    <Overlay open={open} onClose={close} variant="right" label="Shopping cart">
      <div className="flex h-full flex-col">
        <header className="border-b border-ink/10 px-6 py-5">
          <h2 className="text-2xl font-bold">Your cart <span className="text-base font-normal text-muted">({count})</span></h2>
        </header>
        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="font-serif text-xl">Your cart is empty.</p>
            <p className="mt-1 text-sm text-muted">Your next favourite story is waiting.</p>
            <Link href="/shop" onClick={close} className="btn-gold mt-6">Browse books</Link>
          </div>
        ) : (
          <>
            <div className="px-6 pt-4"><FreeShippingBar subtotal={subtotal} /></div>
            <ul className="flex-1 divide-y divide-ink/10 overflow-y-auto px-6" data-lenis-prevent>
              {lines.map(({ book, qty }) => (
                <li key={book.id} className="flex gap-4 py-4">
                  <Link href={`/book/${book.slug}`} onClick={close} className="relative h-24 w-16 shrink-0 overflow-hidden rounded-md shadow-book">
                    <Image src={book.cover} alt="" fill sizes="64px" className="object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/book/${book.slug}`} onClick={close} className="line-clamp-2 font-serif font-semibold hover:text-gold-dark">
                      {book.titleEn ?? book.title}
                    </Link>
                    <p className="text-xs text-muted">{book.author}{book.status === "preorder" && " · Pre-order"}</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <QtyStepper size="sm" value={qty} onChange={(n) => setQty(book.id, n)} />
                      <span className="font-semibold">{price(book.price * qty)}</span>
                    </div>
                  </div>
                  <button onClick={() => remove(book.id)} className="icon-btn h-8 w-8 self-start text-muted hover:text-[#7A2E2E]" aria-label={`Remove ${book.titleEn ?? book.title}`}>
                    <Trash size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <footer className="border-t border-ink/10 bg-white px-6 py-5">
              <div className="flex justify-between text-lg">
                <span>Subtotal</span>
                <strong className="font-serif">{price(subtotal)}</strong>
              </div>
              <p className="mt-1 text-xs text-muted">Shipping and coupons are applied at checkout.</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Link href="/cart" onClick={close} className="btn-outline">View cart</Link>
                <Link href="/checkout" onClick={close} className="btn-gold">Checkout</Link>
              </div>
            </footer>
          </>
        )}
      </div>
    </Overlay>
  );
}
