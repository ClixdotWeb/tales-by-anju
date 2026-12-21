import { test } from "node:test";
import assert from "node:assert/strict";
import { couponDiscount, countsAsRevenue, shippingMethods, stockStatus, DEFAULT_SHIPPING, type Coupon } from "./shop.ts";

const pct: Coupon = { code: "TALES10", label: "", type: "pct", value: 10, active: true };
const flat: Coupon = { code: "WELCOME50", label: "", type: "flat", value: 50, active: true };
const ship: Coupon = { code: "FREESHIP", label: "", type: "ship", value: 0, active: true };

test("percentage coupon rounds to whole rupees", () => {
  assert.equal(couponDiscount(pct, 499), 50); // 49.9 -> 50
  assert.equal(couponDiscount(pct, 100), 10);
});
test("flat coupon never exceeds the subtotal", () => {
  assert.equal(couponDiscount(flat, 500), 50);
  assert.equal(couponDiscount(flat, 30), 30);
});
test("shipping coupon and inactive or missing coupons give no money discount", () => {
  assert.equal(couponDiscount(ship, 1000), 0);
  assert.equal(couponDiscount({ ...pct, active: false }, 1000), 0);
  assert.equal(couponDiscount(null, 1000), 0);
  assert.equal(couponDiscount(undefined, 1000), 0);
});
test("India standard shipping is free from the threshold, express never is", () => {
  const below = shippingMethods("India", DEFAULT_SHIPPING.freeThreshold - 1);
  const at = shippingMethods("India", DEFAULT_SHIPPING.freeThreshold);
  assert.equal(below.find((m) => m.id === "std")!.price, DEFAULT_SHIPPING.inStd);
  assert.equal(at.find((m) => m.id === "std")!.price, 0);
  assert.equal(at.find((m) => m.id === "exp")!.price, DEFAULT_SHIPPING.inExp);
});
test("UK and international use their own rates; unknown country spellings fall back to international", () => {
  assert.equal(shippingMethods("United Kingdom", 100)[0].price, DEFAULT_SHIPPING.ukStd);
  assert.equal(shippingMethods("Japan", 100)[1].price, DEFAULT_SHIPPING.intlExp);
  assert.equal(shippingMethods("india", 100)[0].price, DEFAULT_SHIPPING.intlStd, "country match is case-sensitive; the checkout dropdown always sends the exact name");
});
test("stock status follows stock, but pre-orders stay pre-orders", () => {
  assert.equal(stockStatus({ status: "in_stock" }, 3), "in_stock");
  assert.equal(stockStatus({ status: "in_stock" }, 0), "out_of_stock");
  assert.equal(stockStatus({ status: "out_of_stock" }, 5), "in_stock");
  assert.equal(stockStatus({ status: "preorder" }, 0), "preorder");
});

test("only paid (or partly refunded) orders that aren't cancelled count as revenue", () => {
  assert.equal(countsAsRevenue({ status: "Placed", paymentStatus: "pending" }), false);
  assert.equal(countsAsRevenue({ status: "Placed" }), false);
  assert.equal(countsAsRevenue({ status: "Delivered", paymentStatus: "failed" }), false);
  assert.equal(countsAsRevenue({ status: "Delivered", paymentStatus: "refunded" }), false);
  assert.equal(countsAsRevenue({ status: "Cancelled", paymentStatus: "paid" }), false);
  assert.equal(countsAsRevenue({ status: "Shipped", paymentStatus: "paid" }), true);
  assert.equal(countsAsRevenue({ status: "Delivered", paymentStatus: "partially_refunded" }), true);
});
