/**
 * Stripe and shop-currency settings, checked without loading the SDK (so it can run in unit tests and at start-up).
 */
type Env = Record<string, string | undefined>;

/** Currencies the shop can charge in (same list as src/lib/currency.ts; a unit test keeps them equal). */
export const SHOP_CURRENCIES = ["GBP", "EUR", "CAD", "USD", "INR", "AUD"] as const;
export type ShopCurrency = (typeof SHOP_CURRENCIES)[number];

/** SHOP_CURRENCY, upper-cased; INR (what the catalogue prices are in today) when unset or unknown. */
export function shopCurrency(env: Env = process.env): ShopCurrency {
  const c = (env.SHOP_CURRENCY ?? "").trim().toUpperCase();
  return (SHOP_CURRENCIES as readonly string[]).includes(c) ? (c as ShopCurrency) : "INR";
}

const mode = (key: string | undefined) => (key?.startsWith("sk_live_") || key?.startsWith("pk_live_") || key?.startsWith("rk_live_") ? "live" : key?.match(/^(sk|pk|rk)_test_/) ? "test" : null);

/** Everything that's wrong with the Stripe settings for taking orders. Empty = ready. */
export function stripeConfigProblems(env: Env = process.env): string[] {
  const p: string[] = [];
  const sk = env.STRIPE_SECRET_KEY?.trim(), pk = env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim(), wh = env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!sk) p.push("STRIPE_SECRET_KEY is not set");
  else if (!/^(sk|rk)_(test|live)_/.test(sk)) p.push("STRIPE_SECRET_KEY doesn't look like a Stripe secret key (sk_test_… / sk_live_…)");
  if (!pk) p.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set");
  else if (!/^pk_(test|live)_/.test(pk)) p.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY doesn't look like a publishable key (pk_test_… / pk_live_…)");
  if (!wh) p.push("STRIPE_WEBHOOK_SECRET is not set");
  else if (!wh.startsWith("whsec_")) p.push("STRIPE_WEBHOOK_SECRET doesn't look like a webhook signing secret (whsec_…)");
  if (sk && pk && mode(sk) && mode(pk) && mode(sk) !== mode(pk)) p.push("STRIPE_SECRET_KEY and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY are from different modes (one test, one live)");
  const c = (env.SHOP_CURRENCY ?? "").trim().toUpperCase();
  if (c && !(SHOP_CURRENCIES as readonly string[]).includes(c)) p.push(`SHOP_CURRENCY "${env.SHOP_CURRENCY}" isn't supported (use one of ${SHOP_CURRENCIES.join(", ")})`);
  return p;
}

export const stripeMode = (env: Env = process.env) => mode(env.STRIPE_SECRET_KEY);
export const stripeTaxEnabled = (env: Env = process.env) => env.STRIPE_TAX_ENABLED === "true";
/** Adaptive Pricing (customers pay in their own currency): on unless STRIPE_ADAPTIVE_PRICING=false. */
export const adaptivePricingEnabled = (env: Env = process.env) => env.STRIPE_ADAPTIVE_PRICING !== "false";

/**
 * Test-only override of the Stripe API address (a local fake Stripe for the smoke test). Ignored unless the secret
 * key is a TEST key, so it can never redirect live payments.
 */
export function stripeApiOverride(env: Env = process.env): { host: string; port: number; protocol: "http" | "https" } | null {
  const raw = env.STRIPE_API_BASE?.trim();
  if (!raw || mode(env.STRIPE_SECRET_KEY) !== "test") return null;
  try {
    const u = new URL(raw);
    return { host: u.hostname, port: Number(u.port) || (u.protocol === "http:" ? 80 : 443), protocol: u.protocol === "http:" ? "http" : "https" };
  } catch {
    return null;
  }
}
