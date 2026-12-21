import { unstable_cache } from "next/cache";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db, dbUsable } from "./db";
import * as t from "./schema";
import type { Book, Category, Order } from "../types";
import { seedBooks, seedCategories } from "../seed";
import {
  DEFAULT_CONTENT, DEFAULT_COUPONS, DEFAULT_SHIPPING,
  type Coupon, type Customer, type Enquiry, type PreBooking, type ReturnRequest, type Review, type ShippingRates, type SiteContent,
} from "../shop";

export const STORE_TAG = "store";

/** Everything every visitor needs: the catalogue and public shop settings. */
export type Snapshot = {
  books: Book[];
  categories: Category[];
  coupons: Coupon[];
  shipping: ShippingRates;
  content: SiteContent;
  reviews: Review[];
};

/** Used when no database is configured yet: the starting catalogue, read-only. */
const FALLBACK: Snapshot = {
  books: seedBooks, categories: seedCategories, coupons: DEFAULT_COUPONS, shipping: DEFAULT_SHIPPING, content: DEFAULT_CONTENT, reviews: [],
};

export async function getSetting<T>(key: "coupons" | "shipping" | "content", fallback: T): Promise<T> {
  const r = await db().select({ value: t.settings.value }).from(t.settings).where(eq(t.settings.key, key)).limit(1);
  return (r[0]?.value as T) ?? fallback;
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
  const [books, categories, coupons, shipping, content, reviews, proof] = await Promise.all([
    d.select({ data: t.books.data }).from(t.books).where(eq(t.books.deleted, false)).orderBy(asc(t.books.position), asc(t.books.createdAt)),
    d.select({ data: t.categories.data }).from(t.categories).orderBy(asc(t.categories.position), asc(t.categories.createdAt)),
    getSetting<Coupon[]>("coupons", DEFAULT_COUPONS),
    getSetting<ShippingRates>("shipping", DEFAULT_SHIPPING),
    getSetting<SiteContent>("content", DEFAULT_CONTENT),
    d.select(reviewCols).from(t.reviews).where(publicReview).orderBy(desc(t.reviews.createdAt)).limit(500),
    loadSocialProof(),
  ]);
  return {
    books: books.map((r) => ({ ...r.data, ...(proof.rating.get(r.data.id) ?? { rating: 0, reviewCount: 0 }), sold: proof.sold.get(r.data.id) ?? 0 })),
    categories: categories.map((r) => r.data),
    coupons: coupons.filter((c) => c.active),
    shipping,
    content,
    reviews: reviews.map(toReview),
  };
}

const cachedSnapshot = unstable_cache(loadSnapshot, ["snapshot-v1"], { tags: [STORE_TAG], revalidate: 300 });

/** Cached catalogue; admin changes clear the cache straight away. */
export async function getSnapshot(): Promise<Snapshot> {
  if (!dbUsable()) return FALLBACK;
  try {
    return await cachedSnapshot();
  } catch (e) {
    console.error("[db] Couldn't load the catalogue, showing the starting catalogue instead:", (e as Error).message);
    return FALLBACK;
  }
}

/* ---------- admin & account reads (never cached) ---------- */
/** Columns read with every order: status and payment live in their own columns, which win over the stored JSON. */
export const orderCols = {
  data: t.orders.data, status: t.orders.status, paymentStatus: t.orders.paymentStatus, paymentProvider: t.orders.paymentProvider,
  paymentRef: t.orders.paymentRef, paidAt: t.orders.paidAt, currency: t.orders.currency, deliveredAt: t.orders.deliveredAt,
};
type OrderRow = { data: Order; status: Order["status"]; paymentStatus: Order["paymentStatus"]; paymentProvider: string | null; paymentRef: string | null; paidAt: Date | null; currency: string; deliveredAt: Date | null };
export const toOrder = (r: OrderRow): Order => ({
  ...r.data, status: r.status, paymentStatus: r.paymentStatus, paymentProvider: r.paymentProvider, paymentRef: r.paymentRef,
  paidAt: r.paidAt?.toISOString() ?? null, currency: r.currency, deliveredAt: r.deliveredAt?.toISOString() ?? null,
});

export type AdminState = { orders: Order[]; customers: Customer[]; returns: ReturnRequest[]; enquiries: Enquiry[]; prebookings: PreBooking[]; coupons: Coupon[]; allReviews: Review[] };

export async function loadAdminState(): Promise<AdminState> {
  const d = db();
  const [orders, customers, returns, enquiries, prebookings, coupons, allReviews] = await Promise.all([
    d.select(orderCols).from(t.orders).orderBy(desc(t.orders.createdAt)).limit(2000),
    d.select({ name: t.users.name, email: t.users.email, createdAt: t.users.createdAt }).from(t.users).where(eq(t.users.role, "customer")).orderBy(desc(t.users.createdAt)),
    d.select({ data: t.returns.data }).from(t.returns).orderBy(desc(t.returns.createdAt)),
    d.select({ data: t.enquiries.data }).from(t.enquiries).orderBy(desc(t.enquiries.createdAt)),
    d.select({ data: t.prebookings.data }).from(t.prebookings).orderBy(desc(t.prebookings.createdAt)).limit(2000),
    getSetting<Coupon[]>("coupons", DEFAULT_COUPONS),
    // Every review whatever its status, newest first, for moderation.
    d.select(reviewCols).from(t.reviews).orderBy(desc(t.reviews.createdAt)).limit(2000),
  ]);
  return {
    orders: orders.map(toOrder),
    customers: customers.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
    returns: returns.map((r) => r.data),
    enquiries: enquiries.map((r) => r.data),
    prebookings: prebookings.map((r) => r.data),
    coupons,
    allReviews: allReviews.map(toReview),
  };
}

export async function loadCustomerState(email: string) {
  const d = db();
  const [orders, returns] = await Promise.all([
    d.select(orderCols).from(t.orders).where(eq(t.orders.email, email)).orderBy(desc(t.orders.createdAt)),
    d.select({ data: t.returns.data }).from(t.returns).where(eq(t.returns.email, email)).orderBy(desc(t.returns.createdAt)),
  ]);
  return { orders: orders.map(toOrder), returns: returns.map((r) => r.data) };
}

export async function booksByIds(ids: string[]) {
  if (!ids.length) return [];
  return db().select().from(t.books).where(inArray(t.books.id, ids));
}
