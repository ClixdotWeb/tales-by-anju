import { eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type * as schema from "./schema";
import { books, settings } from "./schema";
import { shopCurrency } from "./stripeConfig";
import { normalizeCoupon, normalizeShipping, type Coupon, type SiteContent } from "../shop";
import { convertBookPrices, convertCoupons, convertShipping, convertText, inrRate } from "../priceConvert";
import type { Book } from "../types";

/** settings row recording which currency the catalogue's numbers are in (missing = rupees, from before SHOP_CURRENCY). */
export const PRICE_CURRENCY_KEY = "price_currency";
const SYMBOL: Record<string, string> = { GBP: "£", EUR: "€", CAD: "CA$", USD: "$", AUD: "A$", INR: "₹" };

/**
 * Runs once at start-up (inside the migration lock). The catalogue was priced in rupees; when SHOP_CURRENCY is
 * something else, the book prices, shipping rates, coupon amounts and rupee amounts in the announcement bar are
 * converted ONCE at PRICE_CONVERT_RATE rupees per unit (GBP: 118 by default), in one transaction, and the result is
 * remembered. Orders are never touched (each keeps the currency it was paid in).
 */
export async function convertCatalogueCurrencyOnce(d: PostgresJsDatabase<typeof schema>) {
  const target = shopCurrency();
  const [row] = await d.select({ value: settings.value }).from(settings).where(eq(settings.key, PRICE_CURRENCY_KEY)).limit(1);
  if (row) {
    const current = (row.value as { currency?: string }).currency;
    if (current && current !== target)
      console.warn(`[prices] Catalogue prices are in ${current} but SHOP_CURRENCY is ${target}. They are converted only once; change prices in admin.`);
    return;
  }
  if (target === "INR") {
    await d.insert(settings).values({ key: PRICE_CURRENCY_KEY, value: { currency: "INR" } }).onConflictDoNothing();
    return;
  }
  const rate = inrRate(target, process.env.PRICE_CONVERT_RATE);
  if (!rate) {
    console.warn(`[prices] SHOP_CURRENCY is ${target} but the prices are in rupees. Set PRICE_CONVERT_RATE (rupees per 1 ${target}) to convert them once, or edit them in admin.`);
    return;
  }

  const n = await d.transaction(async (tx) => {
    const rows = await tx.select({ id: books.id, data: books.data }).from(books);
    for (const r of rows) await tx.update(books).set({ data: convertBookPrices(r.data as Book, rate) }).where(eq(books.id, r.id));

    const get = async (key: string) => (await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1))[0]?.value;
    const put = (key: string, value: unknown) => tx.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });

    const shipping = await get("shipping");
    if (shipping !== undefined) await put("shipping", convertShipping(normalizeShipping(shipping), rate));
    const coupons = await get("coupons");
    if (Array.isArray(coupons)) await put("coupons", convertCoupons((coupons as Coupon[]).map(normalizeCoupon), rate));
    const content = (await get("content")) as SiteContent | undefined;
    if (content && Array.isArray(content.announcements))
      await put("content", { ...content, announcements: content.announcements.map((m) => convertText(String(m), rate, SYMBOL[target] ?? `${target} `)) });

    await put(PRICE_CURRENCY_KEY, { currency: target, from: "INR", rate, at: new Date().toISOString() });
    return rows.length;
  });
  console.warn(`[prices] Converted the catalogue from INR to ${target} at ${rate} rupees = 1 ${target}: ${n} books, shipping rates, coupons, announcement bar (once; check them in admin).`);
}
