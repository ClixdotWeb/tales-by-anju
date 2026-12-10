/**
 * Payment labels the server will record on an order. Until a real gateway is connected (see AUDIT_REPORT.md §6)
 * only the test labels the checkout page produces are accepted, so a hand-made request can't invent a method
 * such as "COD" or "Paid in full". Replace with the gateway's verified payment id once Razorpay is wired in.
 */
const ALLOWED = /^(Card \(test\)|UPI \(test\)( [\w.@-]{2,60})?|Razorpay \((test|mock)\))$/;

export function cleanPaymentMethod(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return ALLOWED.test(s) ? s : null;
}

/** Order / request ids: a readable prefix plus 8 random characters (no 0/O/1/I), so they can't be guessed or collide. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function randomId(prefix: string, bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < 8; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return prefix + out;
}
