import { test } from "node:test";
import assert from "node:assert/strict";
import { adaptivePricingEnabled, shopCurrency, stripeApiOverride, stripeConfigProblems, stripeTaxEnabled } from "./stripeConfig.ts";

const good = { STRIPE_SECRET_KEY: "sk_test_abc", NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_abc", STRIPE_WEBHOOK_SECRET: "whsec_abc" };

test("complete test-mode settings have no problems", () => assert.deepEqual(stripeConfigProblems(good), []));
test("missing or malformed keys are reported", () => {
  assert.equal(stripeConfigProblems({}).length, 3);
  assert.match(stripeConfigProblems({ ...good, STRIPE_SECRET_KEY: "pk_test_abc" }).join(), /secret key/);
  assert.match(stripeConfigProblems({ ...good, STRIPE_WEBHOOK_SECRET: "abc" }).join(), /whsec_/);
});
test("test and live keys can't be mixed", () => {
  assert.match(stripeConfigProblems({ ...good, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_abc" }).join(), /different modes/);
});
test("shop currency: validated, defaults to INR", () => {
  assert.equal(shopCurrency({}), "INR");
  assert.equal(shopCurrency({ SHOP_CURRENCY: "gbp" }), "GBP");
  assert.equal(shopCurrency({ SHOP_CURRENCY: "XYZ" }), "INR");
  assert.match(stripeConfigProblems({ ...good, SHOP_CURRENCY: "XYZ" }).join(), /SHOP_CURRENCY/);
});
test("flags", () => {
  assert.equal(stripeTaxEnabled({}), false);
  assert.equal(stripeTaxEnabled({ STRIPE_TAX_ENABLED: "true" }), true);
  assert.equal(adaptivePricingEnabled({}), true);
  assert.equal(adaptivePricingEnabled({ STRIPE_ADAPTIVE_PRICING: "false" }), false);
});
test("the API override only works with a test key", () => {
  assert.deepEqual(stripeApiOverride({ STRIPE_SECRET_KEY: "sk_test_x", STRIPE_API_BASE: "http://localhost:12111" }), { host: "localhost", port: 12111, protocol: "http" });
  assert.equal(stripeApiOverride({ STRIPE_SECRET_KEY: "sk_live_x", STRIPE_API_BASE: "http://localhost:12111" }), null);
  assert.equal(stripeApiOverride({ STRIPE_SECRET_KEY: "sk_test_x" }), null);
});
