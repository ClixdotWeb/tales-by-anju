import type Stripe from "stripe";
import { stripe } from "@/lib/server/stripe";
import { eventSeen, handleStripeEvent, recordEvent } from "@/lib/server/payments";
import { captureError } from "@/lib/server/monitoring";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe webhook. The raw body is verified against STRIPE_WEBHOOK_SECRET; anything unsigned or tampered with gets 400.
 * Each event id is handled once (stripe_events); a failure returns 500 so Stripe retries it later.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return Response.json({ error: "missing signature" }, { status: 400 });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, secret);
  } catch {
    return Response.json({ error: "bad signature" }, { status: 400 });
  }
  try {
    if (await eventSeen(event.id)) return Response.json({ received: true, duplicate: true });
    const orderId = await handleStripeEvent(event);
    await recordEvent(event, orderId);
    // Only ids and the event type are logged: never card or customer details.
    console.log(`[stripe] ${event.type} ${event.id}${orderId ? ` order ${orderId}` : ""}`);
    return Response.json({ received: true });
  } catch (e) {
    console.error(`[stripe] failed to handle ${event.type} ${event.id}:`, (e as Error).message);
    captureError(e, { kind: "stripe-webhook", event: event.type });
    return Response.json({ error: "handler failed" }, { status: 500 });
  }
}
