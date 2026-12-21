import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { db } from "./db";
import * as t from "./schema";
import { orderCols, toOrder } from "./data";
import { sendMailLater, shopInbox } from "./mail";
import { cartReminderEmail, lowStockEmail, reviewRequestEmail } from "./emailTemplates";
import { cartReminderDue, reviewRequestDays } from "../shop";
import { site } from "../site";

/**
 * Review requests: one email per delivered order, REVIEW_REQUEST_DAYS (default 5) after delivery. Each order is claimed
 * with a conditional update first, so two runs at once never email the same customer twice.
 */
export async function sendReviewRequests(now = new Date()) {
  const cutoff = new Date(now.getTime() - reviewRequestDays() * 86_400_000);
  const due = await db().select({ id: t.orders.id }).from(t.orders)
    .where(and(eq(t.orders.status, "Delivered"), isNull(t.orders.reviewRequestedAt), lt(t.orders.deliveredAt, cutoff)))
    .orderBy(t.orders.deliveredAt).limit(100);
  let sent = 0;
  for (const { id } of due) {
    const [claimed] = await db().update(t.orders).set({ reviewRequestedAt: now })
      .where(and(eq(t.orders.id, id), isNull(t.orders.reviewRequestedAt))).returning(orderCols);
    if (!claimed) continue;
    const o = toOrder(claimed);
    const ids = [...new Set(o.items.map((i) => i.id))];
    const books = ids.length ? await db().select({ id: t.books.id, slug: t.books.slug }).from(t.books).where(and(inArray(t.books.id, ids), eq(t.books.deleted, false))) : [];
    const links = o.items.filter((i, k, all) => all.findIndex((x) => x.id === i.id) === k)
      .map((i) => ({ title: i.title, slug: books.find((b) => b.id === i.id)?.slug }))
      .filter((b): b is { title: string; slug: string } => !!b.slug)
      .map((b) => ({ title: b.title, url: `${site.url}/book/${b.slug}#reviews` }));
    if (!links.length) continue;
    sendMailLater({ to: o.email, ...reviewRequestEmail(o, links) });
    sent++;
  }
  return { due: due.length, sent };
}


/** Unsubscribe link for marketing mail (token checked by /unsubscribe and /api/unsubscribe). */
export const unsubscribeUrl = (email: string, token: string) => `${site.url}/unsubscribe?e=${encodeURIComponent(email)}&t=${encodeURIComponent(token)}`;

/**
 * Abandoned carts: signed-in customers who agreed to marketing email (newsletter, not unsubscribed), whose cart has
 * books, hasn't changed for 24 h (and is under a week old) and who haven't ordered since. One email per cart change.
 */
export async function sendCartReminders(now = new Date()) {
  const rows = await db().execute<{ user_id: number; email: string; name: string; items: { id: string; qty: number }[]; updated_at: Date; token: string }>(sql`
    select c.user_id, u.email, u.name, c.items, c.updated_at, s.unsubscribe_token as token
    from ${t.carts} c
    join ${t.users} u on u.id = c.user_id
    join ${t.subscribers} s on s.email = u.email and s.unsubscribed_at is null
    where c.reminded_at is null and jsonb_array_length(c.items) > 0
      and c.updated_at < ${new Date(now.getTime() - 24 * 3_600_000).toISOString()}::timestamptz and c.updated_at > ${new Date(now.getTime() - 7 * 86_400_000).toISOString()}::timestamptz
      and not exists (select 1 from ${t.orders} o where o.email = u.email and o.created_at > c.updated_at)
    limit 200`);
  let sent = 0;
  for (const r of rows) {
    if (!cartReminderDue({ updatedAt: new Date(r.updated_at), remindedAt: null, lines: r.items.length, consent: true, orderedSince: false }, now)) continue;
    const [claimed] = await db().update(t.carts).set({ remindedAt: now })
      .where(and(eq(t.carts.userId, r.user_id), isNull(t.carts.remindedAt))).returning({ userId: t.carts.userId });
    if (!claimed) continue;
    const ids = r.items.map((i) => i.id);
    const books = ids.length ? await db().select({ id: t.books.id, data: t.books.data }).from(t.books).where(and(inArray(t.books.id, ids), eq(t.books.deleted, false))) : [];
    const items = r.items.map((i) => ({ title: books.find((b) => b.id === i.id)?.data.titleEn ?? books.find((b) => b.id === i.id)?.data.title, qty: i.qty }))
      .filter((i): i is { title: string; qty: number } => !!i.title);
    if (!items.length) continue;
    const unsub = unsubscribeUrl(r.email, r.token);
    sendMailLater({ to: r.email, ...cartReminderEmail(r.name, items, `${site.url}/cart`, unsub), unsubscribeUrl: unsub });
    sent++;
  }
  return { candidates: rows.length, sent };
}

/** Marks a subscriber unsubscribed if the token matches. Always answers the same, so it can't be used to probe emails. */
export async function unsubscribe(email: string, token: string) {
  if (!email || !token) return;
  await db().update(t.subscribers).set({ unsubscribedAt: new Date() })
    .where(and(eq(t.subscribers.email, email.trim().toLowerCase()), eq(t.subscribers.unsubscribeToken, token), isNull(t.subscribers.unsubscribedAt)));
}

/** Books at or below LOW_STOCK_THRESHOLD (default 10) that are still for sale (not pre-orders or eBooks). */
export const lowStockThreshold = () => {
  const n = Number(process.env.LOW_STOCK_THRESHOLD);
  return Number.isInteger(n) && n >= 0 && n <= 1000 ? n : 10;
};
export async function sendLowStockEmail() {
  const limit = lowStockThreshold();
  const rows = await db().select({ id: t.books.id, data: t.books.data }).from(t.books).where(eq(t.books.deleted, false));
  const low = rows.map((r) => r.data).filter((b) => b.status !== "preorder" && b.format !== "eBook" && b.stock <= limit).sort((a, b) => a.stock - b.stock);
  if (!low.length) return { low: 0, sent: false };
  sendMailLater({ to: shopInbox(), ...lowStockEmail(low.map((b) => ({ title: b.titleEn ?? b.title, stock: b.stock, isbn: b.isbn })), limit) });
  return { low: low.length, sent: true };
}
