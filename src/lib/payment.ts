/**
 * No payment gateway is connected yet (the market and currency decision is still open), so the server
 * never trusts a payment label from the browser: every order is recorded as awaiting payment, and online
 * checkout stays switched off unless CHECKOUT_ENABLED=true (meant for test environments until a gateway exists).
 */
export const AWAITING_PAYMENT = "Awaiting payment";

/** CHECKOUT_ENABLED is read on the server at request time. Anything but "true" means off. */
export const checkoutEnabled = (env: Record<string, string | undefined> = process.env) => env.CHECKOUT_ENABLED === "true";

/** Order / request ids: a readable prefix plus 8 random characters (no 0/O/1/I), so they can't be guessed or collide. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function randomId(prefix: string, bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < 8; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return prefix + out;
}
