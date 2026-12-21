import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import * as t from "./schema";
import { counterKey, creditNoteDataFor, invoiceDataFor, invoiceNumber } from "./invoiceDoc";
import { orderCols, toOrder } from "./data";
import { site } from "../site";

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

/** Next number in a gapless series (the counter row is locked until the transaction ends). */
async function nextNumber(tx: Tx, kind: "invoice" | "credit_note", year: number) {
  const key = counterKey(kind, year);
  const [r] = await tx.insert(t.invoiceCounters).values({ key, last: 1 })
    .onConflictDoUpdate({ target: t.invoiceCounters.key, set: { last: sql`${t.invoiceCounters.last} + 1` } })
    .returning({ last: t.invoiceCounters.last });
  return invoiceNumber(kind, year, r.last);
}

/** Issues the invoice for a paid order (once; returns the existing one if already issued). */
export async function issueInvoice(orderId: string) {
  return db().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"invoice:" + orderId}))`);
    const [existing] = await tx.select().from(t.invoices).where(and(eq(t.invoices.orderId, orderId), eq(t.invoices.kind, "invoice"))).limit(1);
    if (existing) return existing;
    const [row] = await tx.select(orderCols).from(t.orders).where(eq(t.orders.id, orderId)).limit(1);
    if (!row || (row.paymentStatus !== "paid" && row.paymentStatus !== "partially_refunded" && row.paymentStatus !== "refunded")) return null;
    const o = toOrder(row);
    const data = invoiceDataFor(o, site, process.env.STRIPE_TAX_ENABLED !== "true");
    const issuedAt = new Date();
    const number = await nextNumber(tx, "invoice", issuedAt.getUTCFullYear());
    const [inv] = await tx.insert(t.invoices).values({ number, kind: "invoice", orderId, amountMinor: data.totalMinor, currency: o.currency, data, issuedAt }).returning();
    return inv;
  });
}

/** Issues a credit note for a refund (amount in minor units) against the order's invoice. */
export async function issueCreditNote(orderId: string, amountMinor: number, reason: string) {
  const invoice = await issueInvoice(orderId);
  if (!invoice || amountMinor <= 0) return null;
  return db().transaction(async (tx) => {
    const issuedAt = new Date();
    const number = await nextNumber(tx, "credit_note", issuedAt.getUTCFullYear());
    const [cn] = await tx.insert(t.invoices).values({
      number, kind: "credit_note", orderId, invoiceNumber: invoice.number, amountMinor, currency: invoice.currency,
      data: creditNoteDataFor(invoice.data, amountMinor, reason), issuedAt,
    }).returning();
    return cn;
  });
}

export async function documentsForOrder(orderId: string) {
  return db().select({ number: t.invoices.number, kind: t.invoices.kind, amountMinor: t.invoices.amountMinor, currency: t.invoices.currency, issuedAt: t.invoices.issuedAt })
    .from(t.invoices).where(eq(t.invoices.orderId, orderId)).orderBy(asc(t.invoices.id));
}

export async function documentByNumber(number: string) {
  const [r] = await db().select({ inv: t.invoices, email: t.orders.email }).from(t.invoices).innerJoin(t.orders, eq(t.orders.id, t.invoices.orderId)).where(eq(t.invoices.number, number)).limit(1);
  return r ?? null;
}
