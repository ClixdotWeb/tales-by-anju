import type Stripe from "stripe";
import type { Order } from "../types";

/** Unpaid orders get 30 minutes to pay (Stripe's minimum session lifetime); the cleanup job releases them after 45. */
export const CHECKOUT_MINUTES = 30;

/** The Stripe Checkout Session parameters for an order. Pure (no network), so it is unit-tested. */
export function checkoutSessionParams(o: Order, opts: { siteUrl: string; couponId?: string | null; adaptivePricing: boolean; tax: boolean; now?: number }): Stripe.Checkout.SessionCreateParams {
  const a = o.amounts!;
  const currency = o.currency.toLowerCase();
  const expiresAt = Math.floor((opts.now ?? Date.now()) / 1000) + CHECKOUT_MINUTES * 60 + 30;
  const p: Stripe.Checkout.SessionCreateParams = {
    mode: "payment",
    client_reference_id: o.id,
    customer_email: o.email,
    metadata: { orderId: o.id },
    // receipt_email: Stripe emails its own payment receipt too (also turn on "Successful payments" receipts in the dashboard).
    payment_intent_data: { metadata: { orderId: o.id }, description: `Tales by Anju order ${o.id}`, receipt_email: o.email },
    line_items: o.items.map((i) => ({
      quantity: i.qty,
      price_data: { currency, unit_amount: Math.round(i.price * 100), product_data: { name: i.title.slice(0, 250), metadata: { bookId: i.id } }, ...(opts.tax ? { tax_behavior: "exclusive" as const } : {}) },
    })),
    shipping_options: o.amounts && o.shippingMethod !== "Digital delivery"
      ? [{ shipping_rate_data: { type: "fixed_amount", display_name: o.shippingMethod.slice(0, 100), fixed_amount: { amount: a.shipping, currency }, ...(opts.tax ? { tax_behavior: "exclusive" as const } : {}) } }]
      : undefined,
    discounts: opts.couponId ? [{ coupon: opts.couponId }] : undefined,
    expires_at: expiresAt,
    success_url: `${opts.siteUrl}/checkout/success?id=${encodeURIComponent(o.id)}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${opts.siteUrl}/cart?cancelled=${encodeURIComponent(o.id)}`,
    // Customers abroad can pay in their own currency; we are still paid (and check the amount) in the shop currency.
    ...(opts.adaptivePricing ? { adaptive_pricing: { enabled: true } } : {}),
    // Stripe emails a receipt for every successful payment.
    ...(opts.tax ? { automatic_tax: { enabled: true }, billing_address_collection: "required" as const } : {}),
  };
  return p;
}


/**
 * Does a completed Checkout Session pay exactly this order? Compared in the order's own currency (with Adaptive Pricing
 * the customer may have paid in theirs, but amount_total/currency stay in ours). Tax added by Stripe Tax is allowed on top.
 */
export function sessionPaysOrder(order: { totalMinor: number; currency: string }, session: { amount_total: number | null; currency: string | null; total_details?: { amount_tax?: number | null } | null }, taxEnabled: boolean) {
  if (!session.currency || session.currency.toUpperCase() !== order.currency.toUpperCase()) return false;
  const tax = taxEnabled ? session.total_details?.amount_tax ?? 0 : 0;
  return (session.amount_total ?? -1) - tax === order.totalMinor;
}

/** Payment status after Stripe reports a charge's refunds. */
export function refundState(amountRefunded: number, amount: number): "refunded" | "partially_refunded" | "paid" {
  if (amountRefunded <= 0) return "paid";
  return amountRefunded >= amount ? "refunded" : "partially_refunded";
}

/**
 * How much of an order may still be refunded, and whether a requested amount (minor units; undefined = everything left)
 * is allowed. Returns the amount to refund or a reason why not.
 */
export function refundAmount(order: { paymentStatus?: string | null; totalMinor: number; amountRefundedMinor: number; paymentRef?: string | null }, requested?: number): { amount: number } | { error: string } {
  if (order.paymentStatus !== "paid" && order.paymentStatus !== "partially_refunded") return { error: "Only paid orders can be refunded." };
  if (!order.paymentRef) return { error: "This order has no Stripe payment to refund." };
  const left = order.totalMinor - order.amountRefundedMinor;
  if (left <= 0) return { error: "This order has already been refunded in full." };
  if (requested === undefined) return { amount: left };
  if (!Number.isInteger(requested) || requested <= 0) return { error: "Enter an amount above 0." };
  if (requested > left) return { error: `You can refund at most ${(left / 100).toFixed(2)}.` };
  return { amount: requested };
}

/** Idempotency key for a refund: the same request (order, amount refunded so far, amount) never refunds twice. */
export const refundKey = (orderId: string, alreadyRefunded: number, amount: number) => `refund-${orderId}-${alreadyRefunded}-${amount}`;
