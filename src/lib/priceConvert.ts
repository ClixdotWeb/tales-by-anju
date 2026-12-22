/**
 * One-off move of a catalogue that was priced in rupees (INR) to another shop currency (e.g. GBP).
 * Pure and self-contained (no imports with runtime code), so it is unit-tested and usable on both server and client.
 */
import type { Coupon, ShippingRates, ShipRate } from "./shop";

/** Rupees per 1 unit of the shop currency, used when PRICE_CONVERT_RATE isn't set. */
export const DEFAULT_INR_RATES: Readonly<Record<string, number>> = { GBP: 118 };

/** The conversion rate for a shop currency: PRICE_CONVERT_RATE (rupees per 1 unit) or the built-in default. */
export function inrRate(currency: string, override?: string | number | null): number | null {
  const o = Number(override);
  if (Number.isFinite(o) && o > 0) return o;
  return DEFAULT_INR_RATES[currency.toUpperCase()] ?? null;
}

const cents = (n: number) => Math.round(n * 100) / 100;

/** A selling price: up to the next whole unit, minus 0.01 (₹450 at 118 → 3.99). Never below 0.99; 0 stays 0. */
export function convertPrice(inr: number, rate: number): number {
  if (!(inr > 0)) return inr;
  return cents(Math.max(0.99, Math.ceil(inr / rate - 1e-9) - 0.01));
}

/** A threshold or fixed discount (free-shipping limit, minimum order, "£5 off"): up to the next whole unit, at least 1; 0 stays 0. */
export function convertAmount(inr: number, rate: number): number {
  if (!(inr > 0)) return inr;
  return Math.max(1, Math.ceil(inr / rate - 1e-9));
}

/** A book's price and regular ("was") price. A "was" price that is no longer above the price is dropped. */
export function convertBookPrices<B extends { price: number; compareAt: number | null }>(b: B, rate: number): B {
  const price = convertPrice(b.price, rate);
  let compareAt = b.compareAt != null && b.compareAt > 0 ? convertPrice(b.compareAt, rate) : null;
  if (compareAt != null && compareAt <= price) compareAt = null;
  return { ...b, price, compareAt };
}

const rateOf = <R extends ShipRate>(r: R, rate: number): R => ({ ...r, base: convertPrice(r.base, rate), perExtra500g: convertPrice(r.perExtra500g, rate) });

/** Every zone's standard and express rates; the free-shipping limit becomes a whole amount. */
export function convertShipping(s: ShippingRates, rate: number): ShippingRates {
  const out = {} as ShippingRates;
  for (const [zone, z] of Object.entries(s) as [keyof ShippingRates, ShippingRates[keyof ShippingRates]][]) {
    out[zone] = {
      std: { ...rateOf(z.std, rate), freeOver: z.std.freeOver != null && z.std.freeOver > 0 ? convertAmount(z.std.freeOver, rate) : z.std.freeOver },
      exp: z.exp ? rateOf(z.exp, rate) : null,
    };
  }
  return out;
}

/** Fixed-amount coupons and minimum orders; percentage and free-shipping coupons don't depend on the currency. */
export function convertCoupons(list: Coupon[], rate: number): Coupon[] {
  return list.map((c) => ({ ...c, value: c.type === "flat" ? convertAmount(c.value, rate) : c.value, minOrder: convertAmount(c.minOrder, rate) }));
}

/** Rupee amounts written in text ("orders over ₹999") become the new currency ("orders over £9"). */
export function convertText(s: string, rate: number, symbol: string): string {
  return s.replace(/(?:₹|Rs\.?\s?|INR\s?)\s?(\d[\d,]*(?:\.\d+)?)/g, (_m, n: string) => `${symbol}${convertAmount(Number(n.replace(/,/g, "")), rate)}`);
}

/** A rupee price written in code (e.g. the featured pre-books) shown in the shop currency; null when there is no rate. */
export function fromInr(inr: number, currency: string): number | null {
  if (currency.toUpperCase() === "INR") return inr;
  const rate = inrRate(currency);
  return rate ? convertPrice(inr, rate) : null;
}
