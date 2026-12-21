import { and, eq, inArray, isNull, lt } from "drizzle-orm";
import { db } from "./db";
import * as t from "./schema";
import { orderCols, toOrder } from "./data";
import { sendMailLater } from "./mail";
import { reviewRequestEmail } from "./emailTemplates";
import { reviewRequestDays } from "../shop";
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

