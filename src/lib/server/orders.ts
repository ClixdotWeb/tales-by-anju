import { and, eq, lt } from "drizzle-orm";
import { db } from "./db";
import * as t from "./schema";
import { stockStatus } from "../shop";
import type { PaymentStatus } from "../types";

/**
 * Releases an order that was never paid: puts the reserved stock back, marks it Cancelled with the given payment status
 * and logs why. Does nothing (returns false) if the order is no longer an unpaid "Placed" order, so the webhook, the
 * cleanup job and the "back to cart" page can all call it without stepping on each other or on a payment that arrived.
 */
export async function releaseUnpaidOrder(orderId: string, reason: string, opts: { paymentStatus?: Extract<PaymentStatus, "failed" | "pending">; actor?: "system" | "customer"; actorEmail?: string | null } = {}) {
  return db().transaction(async (tx) => {
    const [o] = await tx.select().from(t.orders).where(eq(t.orders.id, orderId)).for("update").limit(1);
    if (!o || o.status !== "Placed" || o.paymentStatus !== "pending") return false;
    for (const it of o.data.items) {
      const [b] = await tx.select().from(t.books).where(eq(t.books.id, it.id)).for("update").limit(1);
      if (!b || b.data.status === "preorder" || b.data.format === "eBook") continue;
      const stock = b.data.stock + it.qty;
      await tx.update(t.books).set({ data: { ...b.data, stock, status: stockStatus(b.data, stock) }, updatedAt: new Date() }).where(eq(t.books.id, it.id));
    }
    await tx.update(t.orders)
      .set({ status: "Cancelled", paymentStatus: opts.paymentStatus ?? "failed", data: { ...o.data, status: "Cancelled", cancelReason: reason } })
      .where(eq(t.orders.id, o.id));
    await tx.insert(t.orderEvents).values({ orderId: o.id, fromStatus: "Placed", toStatus: "Cancelled", actorType: opts.actor ?? "system", actorEmail: opts.actorEmail ?? null, note: reason });
    return true;
  });
}

/** Unpaid orders whose payment window has passed (used by the cleanup job). */
export async function overdueUnpaidOrders(now = new Date(), graceMinutes = 45) {
  const cutoff = new Date(now.getTime() - graceMinutes * 60_000);
  return db().select({ id: t.orders.id, sessionId: t.orders.stripeSessionId }).from(t.orders)
    .where(and(eq(t.orders.status, "Placed"), eq(t.orders.paymentStatus, "pending"), lt(t.orders.createdAt, cutoff)))
    .orderBy(t.orders.createdAt).limit(200);
}

/** Records a note on an order's history without changing its status. */
export async function logOrderNote(orderId: string, status: string, note: string, actor: "system" | "admin" | "customer" = "system", actorEmail: string | null = null, actorUserId: number | null = null) {
  await db().insert(t.orderEvents).values({ orderId, fromStatus: status, toStatus: status, actorType: actor, actorEmail, actorUserId, note });
}

