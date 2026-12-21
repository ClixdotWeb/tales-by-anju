import Stripe from "stripe";
import { stripeApiOverride } from "./stripeConfig";

const g = globalThis as unknown as { __tbaStripe?: Stripe };

/** The shared Stripe client. Throws a plain Error (logged, never shown to visitors) if the secret key is missing. */
export function stripe(): Stripe {
  if (!g.__tbaStripe) {
    const key = process.env.STRIPE_SECRET_KEY?.trim();
    if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
    const override = stripeApiOverride();
    g.__tbaStripe = new Stripe(key, {
      maxNetworkRetries: 2,
      timeout: 20_000,
      appInfo: { name: "tales-by-anju" },
      ...(override ?? {}),
    });
  }
  return g.__tbaStripe;
}
