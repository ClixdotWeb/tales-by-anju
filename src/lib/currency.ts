/**
 * Money. The shop charges in ONE currency (SHOP_CURRENCY); there are no "indicative" conversions any more.
 * Customers abroad can still pay in their own currency through Stripe Adaptive Pricing at checkout.
 *
 * Catalogue prices, shipping rates and coupon amounts are entered in major units (e.g. 12.99) of the shop currency.
 * Everything that is charged or stored on an order is computed in integer MINOR units (pence, cents, paise).
 */
export const SHOP_CURRENCIES = ["GBP", "EUR", "CAD", "USD", "INR", "AUD"] as const;
export type ShopCurrency = (typeof SHOP_CURRENCIES)[number];
/** Kept for older imports. */
export type Currency = ShopCurrency;

const LOCALE: Record<ShopCurrency, string> = { GBP: "en-GB", EUR: "en-IE", CAD: "en-CA", USD: "en-US", INR: "en-IN", AUD: "en-AU" };

export function normalizeCurrency(c: string | undefined | null): ShopCurrency {
  const u = (c ?? "").trim().toUpperCase();
  return (SHOP_CURRENCIES as readonly string[]).includes(u) ? (u as ShopCurrency) : "INR";
}

/**
 * The shop currency. On the server it comes from SHOP_CURRENCY; in the browser from what the server rendered
 * (set by <DataProvider>), so server and client markup always agree.
 */
export function shopCurrency(): ShopCurrency {
  if (typeof window === "undefined") return normalizeCurrency(process.env.SHOP_CURRENCY);
  return normalizeCurrency((window as unknown as { __tbaCurrency?: string }).__tbaCurrency);
}
export function setClientCurrency(c: string) {
  if (typeof window !== "undefined") (window as unknown as { __tbaCurrency?: string }).__tbaCurrency = normalizeCurrency(c);
}

/** All supported currencies have 2 decimal places. */
export const toMinor = (major: number) => Math.round(Number(major) * 100);
export const fromMinor = (minor: number) => Math.round(Number(minor)) / 100;
/** Rounds a major-unit amount to whole minor units (e.g. 12.999 → 13.00). */
export const roundMoney = (major: number) => fromMinor(toMinor(major));

const fmt = new Map<string, Intl.NumberFormat>();
/** Formats a major-unit amount, e.g. formatMoney(12.5, "GBP") → "£12.50". Whole rupees drop the decimals. */
export function formatMoney(major: number, currency: string = shopCurrency()) {
  const c = normalizeCurrency(currency);
  const whole = c === "INR" && Number.isInteger(Math.round(major * 100) / 100);
  const key = `${c}:${whole}`;
  if (!fmt.has(key)) fmt.set(key, new Intl.NumberFormat(LOCALE[c], { style: "currency", currency: c, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }));
  return fmt.get(key)!.format(major);
}
export const formatMinor = (minor: number, currency: string = shopCurrency()) => formatMoney(fromMinor(minor), currency);

/** Shop-currency amount (major units). The second argument is ignored (it used to pick an indicative currency). */
export function formatPrice(major: number, _legacy?: unknown) {
  return formatMoney(major);
}

/** e.g. "£" or "₹", for form labels. */
export function currencySymbol(c: string = shopCurrency()) {
  return new Intl.NumberFormat(LOCALE[normalizeCurrency(c)], { style: "currency", currency: normalizeCurrency(c) }).formatToParts(0).find((p) => p.type === "currency")?.value ?? c;
}
