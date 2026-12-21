import { test } from "node:test";
import assert from "node:assert/strict";
import { CHECKOUT_MINUTES, checkoutSessionParams } from "./stripeParams.ts";

const order = {
  id: "TBA-ABCDEFGH", createdAt: "", email: "c@example.com", currency: "GBP", paymentMethod: "", status: "Placed", address: {},
  items: [{ id: "b1", title: "Goat Days", qty: 2, price: 12.99 }], subtotal: 25.98, discount: 2.6, shipping: 4.5, total: 27.88,
  amounts: { subtotal: 2598, discount: 260, shipping: 450, tax: 0, total: 2788 }, shippingMethod: "Standard (3–6 days)",
} as never;

test("Stripe session uses our database amounts, in minor units", () => {
  const p = checkoutSessionParams(order, { siteUrl: "https://shop.test", couponId: "co_1", adaptivePricing: true, tax: false, now: 1_000_000_000_000 });
  assert.equal(p.mode, "payment");
  assert.deepEqual(p.line_items, [{ quantity: 2, price_data: { currency: "gbp", unit_amount: 1299, product_data: { name: "Goat Days", metadata: { bookId: "b1" } } } }]);
  assert.equal(p.shipping_options?.[0].shipping_rate_data?.fixed_amount?.amount, 450);
  assert.deepEqual(p.discounts, [{ coupon: "co_1" }]);
  assert.equal(p.client_reference_id, "TBA-ABCDEFGH");
  assert.deepEqual(p.metadata, { orderId: "TBA-ABCDEFGH" });
  assert.equal(p.customer_email, "c@example.com");
  assert.equal(p.expires_at, 1_000_000_000 + CHECKOUT_MINUTES * 60 + 30);
  assert.deepEqual(p.adaptive_pricing, { enabled: true });
  assert.equal(p.automatic_tax, undefined);
  assert.equal(p.success_url, "https://shop.test/checkout/success?id=TBA-ABCDEFGH&session_id={CHECKOUT_SESSION_ID}");
  assert.equal(p.cancel_url, "https://shop.test/cart?cancelled=TBA-ABCDEFGH");
});
test("with Stripe Tax: automatic tax, billing address, prices exclusive of tax", () => {
  const p = checkoutSessionParams(order, { siteUrl: "https://shop.test", adaptivePricing: false, tax: true });
  assert.deepEqual(p.automatic_tax, { enabled: true });
  assert.equal(p.billing_address_collection, "required");
  assert.equal(p.line_items?.[0].price_data?.tax_behavior, "exclusive");
  assert.equal(p.adaptive_pricing, undefined);
  assert.equal(p.discounts, undefined);
});

import { refundState, sessionPaysOrder } from "./stripeParams.ts";
test("a session pays an order only with the exact amount and currency", () => {
  const o = { totalMinor: 2788, currency: "GBP" };
  assert.equal(sessionPaysOrder(o, { amount_total: 2788, currency: "gbp" }, false), true);
  assert.equal(sessionPaysOrder(o, { amount_total: 2787, currency: "gbp" }, false), false);
  assert.equal(sessionPaysOrder(o, { amount_total: 2788, currency: "eur" }, false), false);
  assert.equal(sessionPaysOrder(o, { amount_total: null, currency: "gbp" }, false), false);
  assert.equal(sessionPaysOrder(o, { amount_total: 3346, currency: "gbp", total_details: { amount_tax: 558 } }, true), true, "Stripe Tax on top");
  assert.equal(sessionPaysOrder(o, { amount_total: 3346, currency: "gbp", total_details: { amount_tax: 558 } }, false), false, "tax only counts when Stripe Tax is on");
});
test("refund status from the charge", () => {
  assert.equal(refundState(0, 1000), "paid");
  assert.equal(refundState(400, 1000), "partially_refunded");
  assert.equal(refundState(1000, 1000), "refunded");
});
