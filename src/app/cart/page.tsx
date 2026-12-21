"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { abandonCheckout } from "@/lib/actions";
import { useCartLines, useShop, useHydrated } from "@/lib/store";
import { usePrice } from "@/lib/hooks";
import { Breadcrumbs, EmptyState, QtyStepper, TaxNote } from "@/components/ui";
import { FreeShippingBar } from "@/components/CartDrawer";
import CouponBox from "@/components/cart/CouponBox";
import { Trash, ChevronLeft, Shield } from "@/components/Icons";

/** Stripe's "back" link lands here with ?cancelled=<order>: end that payment and put the books back on the shelf. */
function CancelledNotice() {
  const id = useSearchParams().get("cancelled");
  const [done, setDone] = useState(false);
  useEffect(() => { if (id) void abandonCheckout(id).then(() => setDone(true)); }, [id]);
  if (!id) return null;
  return <p role="status" className="mt-4 rounded-2xl bg-gold/15 px-4 py-3 text-sm">{done ? "Payment cancelled. Nothing was charged and your cart is still here." : "Cancelling the payment…"}</p>;
}

export default function CartPage() {
  const { lines, subtotal, discount, count } = useCartLines();
  const setQty = useShop((s) => s.setQty);
  const remove = useShop((s) => s.removeFromCart);
  const note = useShop((s) => s.orderNote);
  const setNote = useShop((s) => s.setOrderNote);
  const hydrated = useHydrated((s) => s.hydrated);
  const price = usePrice();

  return (
    <div className="container py-8 md:py-12">
      <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "Cart" }]} />
      <Suspense fallback={null}><CancelledNotice /></Suspense>
      <h1 className="mt-4 text-4xl font-bold">Your cart {hydrated && count > 0 && <span className="text-xl font-normal text-muted">({count} items)</span>}</h1>

      {!hydrated ? (
        <div className="skeleton mt-8 h-64" />
      ) : lines.length === 0 ? (
        <div className="mt-10"><EmptyState title="Your cart is empty" text="Your next favourite story is waiting on our shelves." cta={{ href: "/shop", label: "Start shopping" }} /></div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div>
            <FreeShippingBar subtotal={subtotal} />
            <div className="card mt-4 overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="hidden border-b border-ink/10 bg-page/50 text-xs uppercase tracking-wider text-muted sm:table-header-group">
                  <tr><th className="p-4 font-semibold">Book</th><th className="p-4 font-semibold">Quantity</th><th className="p-4 text-right font-semibold">Total</th><th className="p-4"><span className="sr-only">Remove</span></th></tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {lines.map(({ book, qty }) => (
                    <tr key={book.id} className="grid grid-cols-[auto_1fr_auto] gap-x-4 p-4 sm:table-row sm:p-0">
                      <td className="row-span-2 sm:p-4">
                        <div className="flex items-center gap-4">
                          <Link href={`/book/${book.slug}`} className="relative h-28 w-[74px] shrink-0 overflow-hidden rounded shadow-book">
                            <Image src={book.cover} alt="" fill sizes="74px" className="object-cover" />
                          </Link>
                          <div className="hidden sm:block">
                            <Link href={`/book/${book.slug}`} className="font-serif text-base font-semibold hover:text-gold-dark">{book.titleEn ?? book.title}</Link>
                            <p className="text-xs text-muted">{book.author} · {book.format}{book.status === "preorder" && " · Pre-order"}</p>
                            <p className="mt-1 text-xs">{price(book.price)} each</p>
                          </div>
                        </div>
                      </td>
                      <td className="sm:hidden">
                        <Link href={`/book/${book.slug}`} className="font-serif font-semibold">{book.titleEn ?? book.title}</Link>
                        <p className="text-xs text-muted">{price(book.price)} each</p>
                      </td>
                      <td className="col-start-2 mt-2 sm:mt-0 sm:p-4"><QtyStepper size="sm" value={qty} onChange={(n) => setQty(book.id, n)} label={`Quantity for ${book.titleEn ?? book.title}`} /></td>
                      <td className="col-start-3 row-start-1 text-right font-semibold sm:p-4">{price(book.price * qty)}</td>
                      <td className="col-start-3 row-start-2 text-right sm:p-4">
                        <button onClick={() => remove(book.id)} className="icon-btn h-8 w-8 text-muted hover:text-[#7A2E2E]" aria-label={`Remove ${book.titleEn ?? book.title}`}><Trash size={16} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-6">
              <label htmlFor="note" className="label">Order notes (gift message, delivery instructions)</label>
              <textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="E.g. please gift wrap, it's a birthday present" />
            </div>
            <Link href="/shop" className="mt-6 inline-flex items-center gap-1 text-sm font-semibold hover:text-gold-dark"><ChevronLeft size={16} /> Continue shopping</Link>
          </div>

          <aside className="card h-fit p-6 lg:sticky lg:top-24" aria-label="Order summary">
            <h2 className="text-2xl font-bold">Summary</h2>
            <div className="mt-5"><CouponBox /></div>
            <dl className="mt-6 space-y-2 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{price(subtotal)}</dd></div>
              {discount > 0 && <div className="flex justify-between text-[#2F6B3A]"><dt>Discount</dt><dd>−{price(discount)}</dd></div>}
              <div className="flex justify-between text-muted"><dt>Shipping</dt><dd>Calculated at checkout</dd></div>
              <div className="flex justify-between border-t border-ink/10 pt-3 text-lg font-bold"><dt>Estimated total</dt><dd className="font-serif">{price(subtotal - discount)}</dd></div>
            </dl>
            <p className="mt-2 text-xs text-muted"><TaxNote /></p>
            <Link href="/checkout" className="btn-gold mt-6 w-full py-3">Proceed to checkout</Link>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted"><Shield size={14} /> Secure test-mode checkout</p>
          </aside>
        </div>
      )}
    </div>
  );
}
