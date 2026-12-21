import { eq } from "drizzle-orm";
import { db } from "./db";
import * as t from "./schema";
import { stripe } from "./stripe";
import { adaptivePricingEnabled, stripeTaxEnabled } from "./stripeConfig";
import { checkoutSessionParams } from "./stripeParams";
import { site } from "../site";
import type { Order } from "../types";

/**
 * Creates (or, for the same checkout request, re-uses) the Stripe Checkout Session for an unpaid order and stores its id.
 * Returns the hosted payment page URL. Throws if Stripe's total doesn't match ours, so we never send a customer to pay
 * a different amount than the order says.
 */
export async function startCheckout(o: Order, idempotencyKey: string): Promise<string> {
  const s = stripe();
  const a = o.amounts!;
  // A server-side coupon becomes a one-off Stripe coupon for exactly the discount we calculated.
  const coupon = a.discount > 0
    ? await s.coupons.create({ amount_off: a.discount, currency: o.currency.toLowerCase(), duration: "once", max_redemptions: 1, name: o.coupon ? `${o.coupon} (${o.id})` : `Discount (${o.id})`, metadata: { orderId: o.id } }, { idempotencyKey: `${idempotencyKey}-coupon` })
    : null;
  const tax = stripeTaxEnabled();
  const session = await s.checkout.sessions.create(
    checkoutSessionParams(o, { siteUrl: site.url, couponId: coupon?.id, adaptivePricing: adaptivePricingEnabled(), tax }),
    { idempotencyKey: `${idempotencyKey}-session` }
  );
  // With Stripe Tax the total grows by the tax; without it, it must be exactly our total.
  const expected = a.total;
  const got = (session.amount_total ?? 0) - (tax ? session.total_details?.amount_tax ?? 0 : 0);
  if (got !== expected || session.currency?.toUpperCase() !== o.currency.toUpperCase()) {
    await s.checkout.sessions.expire(session.id).catch(() => {});
    throw new Error(`Stripe session total ${session.amount_total} ${session.currency} doesn't match order ${o.id} (${expected} ${o.currency})`);
  }
  await db().update(t.orders)
    .set({ stripeSessionId: session.id, paymentProvider: "stripe", paymentExpiresAt: new Date(session.expires_at * 1000) })
    .where(eq(t.orders.id, o.id));
  if (!session.url) throw new Error(`Stripe session ${session.id} has no URL`);
  return session.url;
}

/** The payment page of an order's still-open session, or null when it has expired / completed. */
export async function openCheckoutUrl(sessionId: string | null | undefined) {
  if (!sessionId) return null;
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  return session.status === "open" ? session.url : null;
}
