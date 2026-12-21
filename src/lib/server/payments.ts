import type Stripe from "stripe";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { db } from "./db";
import * as t from "./schema";
import { stripe } from "./stripe";
import { stripeTaxEnabled } from "./stripeConfig";
import { refundAmount, refundKey, refundState, sessionPaysOrder } from "./stripeParams";
import { logOrderNote, releaseUnpaidOrder } from "./orders";
import { toOrder, orderCols } from "./data";
import { sendMailLater, shopInbox } from "./mail";
import { orderEmail, orderShopEmail, paymentIssueShopEmail, refundEmail } from "./emailTemplates";
import { captureError } from "./monitoring";
import { issueCreditNote, issueInvoice } from "./invoices";

/** Orders paid by an asynchronous method (bank debit etc.) get this long before the cleanup job gives up on them. */
const ASYNC_PAYMENT_DAYS = 10;

const orderIdOf = (s: Stripe.Checkout.Session) => s.metadata?.orderId || s.client_reference_id || null;
const piId = (pi: string | Stripe.PaymentIntent | null | undefined) => (typeof pi === "string" ? pi : pi?.id ?? null);

async function flag(orderId: string, status: string, note: string) {
  await db().update(t.orders).set({ paymentFlag: note }).where(eq(t.orders.id, orderId));
  await logOrderNote(orderId, status, note);
  sendMailLater({ to: shopInbox(), ...paymentIssueShopEmail(orderId, note) });
}

/**
 * Marks an order paid from a completed Checkout Session, after checking the session pays exactly this order.
 * Idempotent: an order that is already paid is left alone.
 */
export async function markPaid(session: Stripe.Checkout.Session): Promise<string | null> {
  const orderId = orderIdOf(session);
  if (!orderId) return null;
  const outcome = await db().transaction(async (tx) => {
    const [o] = await tx.select().from(t.orders).where(eq(t.orders.id, orderId)).for("update").limit(1);
    if (!o) return { kind: "missing" as const };
    if (o.paymentStatus === "paid" || o.paymentStatus === "refunded" || o.paymentStatus === "partially_refunded") return { kind: "already" as const };
    if (o.stripeSessionId && o.stripeSessionId !== session.id) return { kind: "other-session" as const, status: o.status };
    if (!sessionPaysOrder({ totalMinor: o.totalMinor, currency: o.currency }, session, stripeTaxEnabled()))
      return { kind: "mismatch" as const, status: o.status, detail: `Stripe ${session.amount_total} ${session.currency}, order ${o.totalMinor} ${o.currency}` };
    const paidAt = new Date();
    const taxMinor = stripeTaxEnabled() ? session.total_details?.amount_tax ?? 0 : 0;
    const data = { ...o.data, paymentMethod: "Card / wallet (Stripe)", ...(taxMinor && o.data.amounts ? { amounts: { ...o.data.amounts, tax: taxMinor, total: o.data.amounts.total + taxMinor } } : {}) };
    if (o.status === "Cancelled") {
      // Paid after the order was released (stock may be gone): record the payment, keep it cancelled, let the shop decide.
      await tx.update(t.orders).set({ paymentStatus: "paid", paidAt, paymentRef: piId(session.payment_intent), paymentProvider: "stripe", data }).where(eq(t.orders.id, o.id));
      return { kind: "paid-after-cancel" as const, status: o.status };
    }
    // With Stripe Tax the customer paid our total plus tax: record both, so refunds and invoices use what was charged.
    const [next] = await tx.update(t.orders)
      .set({ status: "Confirmed", paymentStatus: "paid", paidAt, paymentRef: piId(session.payment_intent), paymentProvider: "stripe", paymentExpiresAt: null, taxMinor, totalMinor: o.totalMinor + taxMinor, data: { ...data, status: "Confirmed" } })
      .where(eq(t.orders.id, o.id)).returning(orderCols);
    await tx.insert(t.orderEvents).values({ orderId: o.id, fromStatus: o.status, toStatus: "Confirmed", actorType: "system", note: "Payment received (Stripe)" });
    return { kind: "paid" as const, order: toOrder(next) };
  });
  if (outcome.kind === "paid") {
    const o = outcome.order;
    await issueInvoice(o.id).catch((e) => { console.error("[invoice]", (e as Error).message); captureError(e, { kind: "invoice" }); });
    sendMailLater({ to: o.email, ...orderEmail("Confirmed", o) }, { to: shopInbox(), replyTo: o.email, ...orderShopEmail(o) });
  } else if (outcome.kind === "mismatch") {
    await flag(orderId, outcome.status, `Payment NOT accepted: amount or currency doesn't match (${outcome.detail}). Check in Stripe and refund if needed.`);
    captureError(new Error(`Stripe amount mismatch for ${orderId}`), { kind: "stripe-mismatch" });
  } else if (outcome.kind === "paid-after-cancel") {
    await flag(orderId, "Cancelled", "Payment arrived after this order was cancelled (payment window passed). Refund it, or reinstate the order if the books are available.");
  } else if (outcome.kind === "other-session") {
    await flag(orderId, outcome.status, `A different Stripe session (${session.id}) was paid for this order. Check for a double payment.`);
  }
  return orderId;
}

/** Checkout finished but the payment method settles later (bank debit…): keep the stock reserved for longer. */
async function awaitAsyncPayment(session: Stripe.Checkout.Session) {
  const orderId = orderIdOf(session);
  if (!orderId) return null;
  const until = new Date(Date.now() + ASYNC_PAYMENT_DAYS * 86_400_000);
  const r = await db().update(t.orders).set({ paymentExpiresAt: until })
    .where(and(eq(t.orders.id, orderId), eq(t.orders.paymentStatus, "pending"))).returning({ status: t.orders.status });
  if (r.length) await logOrderNote(orderId, r[0].status, "Checkout completed; waiting for the bank to confirm the payment");
  return orderId;
}

async function orderByPaymentIntent(pi: string | null) {
  if (!pi) return null;
  const [o] = await db().select(orderCols).from(t.orders).where(eq(t.orders.paymentRef, pi)).limit(1);
  return o ? { ...toOrder(o) } : null;
}

/** Handles one verified Stripe event. Returns the order it concerned, if any. Every branch is safe to run twice. */
export async function handleStripeEvent(event: Stripe.Event): Promise<string | null> {
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      return s.payment_status === "paid" || s.payment_status === "no_payment_required" ? markPaid(s) : awaitAsyncPayment(s);
    }
    case "checkout.session.async_payment_succeeded":
      return markPaid(event.data.object);
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      const id = orderIdOf(event.data.object);
      if (id) await releaseUnpaidOrder(id, event.type === "checkout.session.expired" ? "Payment not completed (checkout expired)" : "Payment not completed (payment failed)");
      return id;
    }
    case "charge.refunded": {
      const c = event.data.object;
      const o = await orderByPaymentIntent(piId(c.payment_intent));
      if (!o) return null;
      const state = refundState(c.amount_refunded, c.amount);
      if (state === "paid") return o.id;
      const before = o.amountRefundedMinor ?? 0;
      await db().update(t.orders).set({ paymentStatus: state, amountRefundedMinor: c.amount_refunded }).where(eq(t.orders.id, o.id));
      if (c.amount_refunded > before) {
        await logOrderNote(o.id, o.status, `Refund recorded by Stripe: ${(c.amount_refunded - before) / 100} ${c.currency.toUpperCase()} (total refunded ${c.amount_refunded / 100})`);
        sendMailLater({ to: o.email, ...refundEmail(o, c.amount_refunded - before, state === "refunded") });
        await issueCreditNote(o.id, c.amount_refunded - before, state === "refunded" ? "Full refund" : "Partial refund").catch((e) => { console.error("[credit note]", (e as Error).message); captureError(e, { kind: "credit-note" }); });
      }
      return o.id;
    }
    case "charge.dispute.created": {
      const d = event.data.object;
      const o = await orderByPaymentIntent(piId(d.payment_intent));
      if (!o) return null;
      await db().update(t.orders).set({ disputeStatus: d.status }).where(eq(t.orders.id, o.id));
      await flag(o.id, o.status, `Chargeback opened (${d.reason}, ${d.amount / 100} ${d.currency.toUpperCase()}). Respond in the Stripe dashboard before the deadline.`);
      return o.id;
    }
    default:
      return null;
  }
}

/** Has this event already been handled? */
export async function eventSeen(id: string) {
  const [r] = await db().select({ id: t.stripeEvents.id }).from(t.stripeEvents).where(eq(t.stripeEvents.id, id)).limit(1);
  return !!r;
}
export async function recordEvent(e: Stripe.Event, orderId: string | null) {
  await db().insert(t.stripeEvents).values({ id: e.id, type: e.type, orderId }).onConflictDoNothing();
}

/**
 * Cleanup job: unpaid orders past their payment window (+15 minutes; 45 minutes after creation when no session was made).
 * Asks Stripe first, so a payment whose webhook was missed is still recorded instead of being cancelled.
 */
export async function expireOverdueOrders(now = new Date()) {
  const graceCutoff = new Date(now.getTime() - 15 * 60_000);
  const createdCutoff = new Date(now.getTime() - 45 * 60_000);
  const rows = await db().select({ id: t.orders.id, sid: t.orders.stripeSessionId }).from(t.orders)
    .where(and(
      eq(t.orders.status, "Placed"), eq(t.orders.paymentStatus, "pending"),
      or(lt(t.orders.paymentExpiresAt, graceCutoff), and(isNull(t.orders.paymentExpiresAt), lt(t.orders.createdAt, createdCutoff))),
    ))
    .orderBy(t.orders.createdAt).limit(200);
  let released = 0, paid = 0, failed = 0;
  for (const r of rows) {
    try {
      if (r.sid) {
        const s = await stripe().checkout.sessions.retrieve(r.sid);
        if (s.status === "complete" && s.payment_status === "paid") { await markPaid(s); paid++; continue; }
        if (s.status === "complete") continue; // async payment still settling: its own deadline applies
        if (s.status === "open") await stripe().checkout.sessions.expire(r.sid).catch(() => {});
      }
      if (await releaseUnpaidOrder(r.id, "Payment not completed (payment window passed)")) released++;
    } catch (e) {
      failed++;
      captureError(e, { kind: "expire-orders" });
      console.error(`[cleanup] order ${r.id}:`, (e as Error).message);
    }
  }
  return { checked: rows.length, released, paid, failed };
}

/**
 * Asks Stripe to refund (part of) an order's payment. The order's payment status changes when Stripe's
 * charge.refunded webhook arrives; here we only log the request. Idempotent per (order, refunded so far, amount).
 */
export async function requestRefund(orderId: string, requested: number | undefined, actor: { type: "admin" | "customer" | "system"; userId?: number | null; email?: string | null }, reason: string) {
  const [o] = await db().select().from(t.orders).where(eq(t.orders.id, orderId)).limit(1);
  if (!o) throw new RefundError("That order no longer exists.");
  const r = refundAmount({ paymentStatus: o.paymentStatus, totalMinor: o.totalMinor, amountRefundedMinor: o.amountRefundedMinor, paymentRef: o.paymentRef }, requested);
  if ("error" in r) throw new RefundError(r.error);
  const refund = await stripe().refunds.create(
    { payment_intent: o.paymentRef!, amount: r.amount, reason: "requested_by_customer", metadata: { orderId, requestedBy: actor.type } },
    { idempotencyKey: refundKey(orderId, o.amountRefundedMinor, r.amount) }
  );
  await logOrderNote(orderId, o.status, `Refund of ${(r.amount / 100).toFixed(2)} ${o.currency} requested (${reason}); Stripe refund ${refund.id}`, actor.type, actor.email ?? null, actor.userId ?? null);
  return { refundId: refund.id, amount: r.amount, currency: o.currency, full: r.amount === o.totalMinor - o.amountRefundedMinor };
}

/** A refund that can't be made, with a message that is safe to show. */
export class RefundError extends Error {}
