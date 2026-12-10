import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPaymentMethod, randomId } from "./payment.ts";

test("only the labels the checkout page produces are accepted", () => {
  for (const ok of ["Card (test)", "UPI (test) meera@okbank", "UPI (test)", "Razorpay (test)", "Razorpay (mock)"]) assert.equal(cleanPaymentMethod(ok), ok);
});
test("invented or unsupported methods are rejected", () => {
  for (const bad of ["COD", "Cash on delivery", "Paid in full", "", "  ", "Card", "UPI (test) <script>", "Razorpay (live)", null, undefined, 5, "Card (test)\nPaid"]) assert.equal(cleanPaymentMethod(bad), null, String(bad));
});
test("ids have the prefix, 8 unambiguous characters, and differ", () => {
  const a = randomId("TBA-", crypto.getRandomValues(new Uint8Array(8)));
  const b = randomId("TBA-", crypto.getRandomValues(new Uint8Array(8)));
  assert.match(a, /^TBA-[2-9A-HJ-NP-Z]{8}$/);
  assert.notEqual(a, b);
});
