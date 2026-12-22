import { unstable_cache } from "next/cache";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db, dbUsable } from "./db";
import * as t from "./schema";
import type { Book, Category, Order } from "../types";
import { seedBooks, seedCategories } from "../seed";
import { shopCurrency, type ShopCurrency } from "../currency";
import {
  DEFAULT_CONTENT, DEFAULT_SHIPPING, normalizeCoupon, normalizeShipping, returnWindowDays,
  type Coupon, type Customer, type Enquiry, type PreBooking, type ReturnRequest, type Review, type ShippingRates, type SiteContent,
} from "../shop";

export const STORE_TAG = "store";

/** Everything every visitor needs: the catalogue and public shop settings. Coupon codes are NOT in here: they are checked one at a time on the server. */
export type Snapshot = {
  /** SHOP_CURRENCY: every price on the site is in this currency. */
  currency: ShopCurrency;
  /** True when Stripe Tax adds tax at checkout; false when prices already include all taxes. */
  taxAtCheckout: boolean;
  /** Days after delivery a return can be requested (RETURN_WINDOW_DAYS). */
  returnWindowDays: number;
  /** Production with the database down: the site shows a maintenance page. */
  maintenance?: boolean;
  books: Book[];
  categories: Category[];
  shipping: ShippingRates;
  content: SiteContent;
  reviews: Review[];
};

/** Production without a working database: nothing to show, and the layout shows the maintenance page. */
const MAINTENANCE: Snapshot = {
  currency: shopCurrency(), taxAtCheckout: false, returnWindowDays: 7, books: [], categories: [], shipping: DEFAULT_SHIPPING, content: DEFAULT_CONTENT, reviews: [], maintenance: true,
};

/** Development without a database: the starting catalogue, read-only. */
const FALLBACK: Snapshot = {
  currency: shopCurrency(), taxAtCheckout: false, returnWindowDays: 7, books: seedBooks, categories: seedCategories, shipping: DEFAULT_SHIPPING, content: DEFAULT_CONTENT, reviews: [],
};

export async function getSetting<T>(key: "coupons" | "shipping" | "content", fallback: T): Promise<T> {
  const r = await db().select({ value: t.settings.value }).from(t.settings).where(eq(t.settings.key, key)).limit(1);
  return (r[0]?.value as T) ?? fallback;
}

/** All coupons with their rule fields filled in (older saved coupons get the safe defaults). Server only. */
export async function loadCoupons(): Promise<Coupon[]> {
  return (await getSetting<Coupon[]>("coupons", [])).map(normalizeCoupon);
}

/** How often a code has been used, overall and by one email, counting only orders that aren't cancelled. */
export async function couponUses(code: string, email: string | null, d: Pick<ReturnType<typeof db>, "select"> = db()) {
  const [r] = await d
    .select({
      total: sql<number>`count(*)::int`,
      mine: sql<number>`count(*) filter (where ${t.couponRedemptions.email} = ${email ?? ""})::int`,
    })
    .from(t.couponRedemptions)
    .innerJoin(t.orders, eq(t.orders.id, t.couponRedemptions.orderId))
    .where(and(eq(t.couponRedemptions.code, code), ne(t.orders.status, "Cancelled")));
  return { usedTotal: r?.total ?? 0, usedByUser: email ? r?.mine ?? 0 : 0 };
}

/** Reviews shown to the public: only the ones the admin approved. */
export const publicReview = eq(t.reviews.status, "approved");
const reviewCols = { data: t.reviews.data, status: t.reviews.status, verified: t.reviews.verified };
const toReview = (r: { data: Review; status: Review["status"]; verified: boolean }): Review => ({ ...r.data, status: r.status, verified: r.verified });

/**
 * Social proof is computed, never stored: ratings and review counts from published reviews, "sold" from paid orders.
 * Whatever rating/reviewCount/sold a book's JSON still holds (old demo numbers) is ignored.
 */
async function loadSocialProof() {
  const d = db();
  const [ratings, sold] = await Promise.all([
    d.select({ bookId: t.reviews.bookId, avg: sql<string>`avg((${t.reviews.data}->>'rating')::numeric)`, n: sql<number>`count(*)::int` })
      .from(t.reviews).where(publicReview).groupBy(t.reviews.bookId),
    d.execute<{ id: string; qty: number }>(sql`
      select item->>'id' as id, sum((item->>'qty')::int)::int as qty
      from ${t.orders}, jsonb_array_elements(${t.orders.data}->'items') as item
      where ${t.orders.status} <> 'Cancelled' and ${t.orders.paymentStatus} in ('paid', 'partially_refunded')
      group by 1`),
  ]);
  return {
    rating: new Map(ratings.map((r) => [r.bookId, { rating: Math.round(Number(r.avg) * 10) / 10, reviewCount: r.n }])),
    sold: new Map([...sold].map((r) => [r.id, Number(r.qty)])),
  };
}

async function loadSnapshot(): Promise<Snapshot> {
  const d = db();
  const [books, categories, shipping, content, reviews, proof] = await Promise.all([
    d.select({ data: t.books.data }).from(t.books).where(eq(t.books.deleted, false)).orderBy(asc(t.books.position), asc(t.books.createdAt)),
    d.select({ data: t.categories.data }).from(t.categories).orderBy(asc(t.categories.position), asc(t.categories.createdAt)),
    getSetting<unknown>("shipping", DEFAULT_SHIPPING).then(normalizeShipping),
    getSetting<SiteContent>("content", DEFAULT_CONTENT),
    d.select(reviewCols).from(t.reviews).where(publicReview).orderBy(desc(t.reviews.createdAt)).limit(500),
    loadSocialProof(),
  ]);
  return {
    currency: shopCurrency(),
    taxAtCheckout: false,
    returnWindowDays: 7,
    books: books.map((r) => ({ ...r.data, ...(proof.rating.get(r.data.id) ?? { rating: 0, reviewCount: 0 }), sold: proof.sold.get(r.data.id) ?? 0 })),
    categories: categories.map((r) => r.data),
    shipping,
    content,
    reviews: reviews.map(toReview),
  };
}

const cachedSnapshot = unstable_cache(loadSnapshot, ["snapshot-v2"], { tags: [STORE_TAG], revalidate: 300 });

/** Cached catalogue; admin changes clear the cache straight away. */
export async function getSnapshot(): Promise<Snapshot> {
  // Currency and tax mode are env settings read per request, so a cached catalogue never carries stale ones.
  const env = { currency: shopCurrency(), taxAtCheckout: process.env.STRIPE_TAX_ENABLED === "true", returnWindowDays: returnWindowDays() };
  // No database: development shows the demo catalogue; production shows a maintenance page (never demo books with
  // demo prices that can't be bought).
  const down = () => (process.env.NODE_ENV === "production" ? { ...MAINTENANCE, ...env } : { ...FALLBACK, ...env });
  if (!dbUsable()) return down();
  try {
    return { ...(await cachedSnapshot()), ...env };
  } catch (e) {
    console.error("[db] Couldn't load the catalogue:", (e as Error).message);
    return down();
  }
}

/* ---------- admin & account reads (never cached) ---------- */
/** Columns read with every order: status and payment live in their own columns, which win over the stored JSON. */
export const orderCols = {
  data: t.orders.data, status: t.orders.status, paymentStatus: t.orders.paymentStatus, paymentProvider: t.orders.paymentProvider,
  paymentRef: t.orders.paymentRef, paidAt: t.orders.paidAt, currency: t.orders.currency, deliveredAt: t.orders.deliveredAt,
  totalMinor: t.orders.totalMinor, taxMinor: t.orders.taxMinor, amountRefundedMinor: t.orders.amountRefundedMinor, disputeStatus: t.orders.disputeStatus,
  paymentFlag: t.orders.paymentFlag, stripeSessionId: t.orders.stripeSessionId,
  carrier: t.orders.carrier, trackingNumber: t.orders.trackingNumber, trackingUrl: t.orders.trackingUrl, shippedAt: t.orders.shippedAt,
};
type OrderRow = {
  data: Order; status: Order["status"]; paymentStatus: Order["paymentStatus"]; paymentProvider: string | null; paymentRef: string | null; paidAt: Date | null;
  currency: string; deliveredAt: Date | null; totalMinor: number; taxMinor: number; amountRefundedMinor: number; disputeStatus: string | null; paymentFlag: string | null; stripeSessionId: string | null;
  carrier: string | null; trackingNumber: string | null; trackingUrl: string | null; shippedAt: Date | null;
};
export const toOrder = (r: OrderRow): Order => ({
  ...r.data, status: r.status, paymentStatus: r.paymentStatus, paymentProvider: r.paymentProvider, paymentRef: r.paymentRef,
  paidAt: r.paidAt?.toISOString() ?? null, currency: r.currency, deliveredAt: r.deliveredAt?.toISOString() ?? null,
  totalMinor: r.totalMinor, taxMinor: r.taxMinor, amountRefundedMinor: r.amountRefundedMinor, disputeStatus: r.disputeStatus, paymentFlag: r.paymentFlag, stripeSessionId: r.stripeSessionId,
  tracking: r.carrier ? { carrier: r.carrier, number: r.trackingNumber ?? "", url: r.trackingUrl } : undefined, shippedAt: r.shippedAt?.toISOString() ?? null,
});

export type AdminState = { orders: Order[]; customers: Customer[]; returns: ReturnRequest[]; enquiries: Enquiry[]; prebookings: PreBooking[]; coupons: Coupon[]; couponUses: Record<string, number>; allReviews: Review[] };

export async function loadAdminState(): Promise<AdminState> {
  const d = db();
  const [orders, customers, returns, enquiries, prebookings, coupons, allReviews, uses] = await Promise.all([
    d.select(orderCols).from(t.orders).orderBy(desc(t.orders.createdAt)).limit(2000),
    d.select({ name: t.users.name, email: t.users.email, createdAt: t.users.createdAt }).from(t.users).where(eq(t.users.role, "customer")).orderBy(desc(t.users.createdAt)),
    d.select({ data: t.returns.data }).from(t.returns).orderBy(desc(t.returns.createdAt)),
    d.select({ data: t.enquiries.data }).from(t.enquiries).orderBy(desc(t.enquiries.createdAt)),
    d.select({ data: t.prebookings.data }).from(t.prebookings).orderBy(desc(t.prebookings.createdAt)).limit(2000),
    loadCoupons(),
    // Every review whatever its status, newest first, for moderation.
    d.select(reviewCols).from(t.reviews).orderBy(desc(t.reviews.createdAt)).limit(2000),
    d.select({ code: t.couponRedemptions.code, n: sql<number>`count(*)::int` }).from(t.couponRedemptions)
      .innerJoin(t.orders, eq(t.orders.id, t.couponRedemptions.orderId)).where(ne(t.orders.status, "Cancelled")).groupBy(t.couponRedemptions.code),
  ]);
  return {
    orders: orders.map(toOrder),
    customers: customers.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
    returns: returns.map((r) => r.data),
    enquiries: enquiries.map((r) => r.data),
    prebookings: prebookings.map((r) => r.data),
    coupons,
    couponUses: Object.fromEntries(uses.map((u) => [u.code, u.n])),
    allReviews: allReviews.map(toReview),
  };
}

export async function loadCustomerState(email: string, userId?: number) {
  const d = db();
  const [orders, returns, addresses] = await Promise.all([
    d.select(orderCols).from(t.orders).where(eq(t.orders.email, email)).orderBy(desc(t.orders.createdAt)),
    d.select({ data: t.returns.data }).from(t.returns).where(eq(t.returns.email, email)).orderBy(desc(t.returns.createdAt)),
    userId ? d.select().from(t.addresses).where(eq(t.addresses.userId, userId)).orderBy(asc(t.addresses.id)) : Promise.resolve([]),
  ]);
  return { orders: orders.map(toOrder), returns: returns.map((r) => r.data), addresses: addresses.map((r) => ({ ...r.data, id: String(r.id) })) };
}

export async function booksByIds(ids: string[]) {
  if (!ids.length) return [];
  return db().select().from(t.books).where(inArray(t.books.id, ids));
}
