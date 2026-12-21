import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutEnabled, randomId } from "./payment.ts";

test("checkout is off unless CHECKOUT_ENABLED is exactly 'true'", () => {
  assert.equal(checkoutEnabled({}), false);
  for (const v of ["", "false", "1", "TRUE", "yes", " true"]) assert.equal(checkoutEnabled({ CHECKOUT_ENABLED: v }), false, v);
  assert.equal(checkoutEnabled({ CHECKOUT_ENABLED: "true" }), true);
});
test("ids have the prefix, 8 unambiguous characters, and differ", () => {
  const a = randomId("TBA-", crypto.getRandomValues(new Uint8Array(8)));
  const b = randomId("TBA-", crypto.getRandomValues(new Uint8Array(8)));
  assert.match(a, /^TBA-[2-9A-HJ-NP-Z]{8}$/);
  assert.notEqual(a, b);
});
