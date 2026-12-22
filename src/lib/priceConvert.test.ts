import { test } from "node:test";
import assert from "node:assert/strict";
import { convertAmount, convertBookPrices, convertCoupons, convertPrice, convertShipping, convertText, fromInr, inrRate } from "./priceConvert.ts";

test("rate: PRICE_CONVERT_RATE wins, else the built-in GBP rate, else none", () => {
  assert.equal(inrRate("GBP"), 118);
  assert.equal(inrRate("gbp", "100"), 100);
  assert.equal(inrRate("GBP", "abc"), 118);
  assert.equal(inrRate("EUR"), null);
  assert.equal(inrRate("EUR", 95), 95);
});

test("selling prices end in .99, never below 0.99; zero stays zero", () => {
  assert.equal(convertPrice(450, 118), 3.99);
  assert.equal(convertPrice(999, 118), 8.99);
  assert.equal(convertPrice(49, 118), 0.99);
  assert.equal(convertPrice(236, 118), 1.99); // exactly 2 units
  assert.equal(convertPrice(0, 118), 0);
});

test("thresholds and fixed discounts become whole amounts", () => {
  assert.equal(convertAmount(999, 118), 9);
  assert.equal(convertAmount(50, 118), 1);
  assert.equal(convertAmount(0, 118), 0);
});

test("a book's 'was' price is kept only when still above the price", () => {
  assert.deepEqual(convertBookPrices({ id: "a", price: 450, compareAt: 599 }, 118), { id: "a", price: 3.99, compareAt: 5.99 });
  assert.deepEqual(convertBookPrices({ price: 450, compareAt: 460 }, 118), { price: 3.99, compareAt: null });
  assert.deepEqual(convertBookPrices({ price: 450, compareAt: null }, 118), { price: 3.99, compareAt: null });
});

test("shipping: every zone, both speeds; free-shipping limit whole; missing express stays missing", () => {
  const s = convertShipping({
    india: { std: { base: 49, perExtra500g: 20, eta: "3–6", freeOver: 999 }, exp: null },
    uk: { std: { base: 899, perExtra500g: 300, eta: "7–12", freeOver: null }, exp: { base: 1499, perExtra500g: 450, eta: "4–6" } },
    europe: { std: { base: 999, perExtra500g: 0, eta: "x", freeOver: null }, exp: null },
    canada: { std: { base: 1099, perExtra500g: 400, eta: "x", freeOver: null }, exp: null },
    world: { std: { base: 1199, perExtra500g: 400, eta: "x", freeOver: null }, exp: null },
  }, 118);
  assert.deepEqual(s.india, { std: { base: 0.99, perExtra500g: 0.99, eta: "3–6", freeOver: 9 }, exp: null });
  assert.deepEqual(s.uk, { std: { base: 7.99, perExtra500g: 2.99, eta: "7–12", freeOver: null }, exp: { base: 12.99, perExtra500g: 3.99, eta: "4–6" } });
  assert.equal(s.europe.std.perExtra500g, 0);
});

test("coupons: fixed amounts and minimum orders convert; percentages don't", () => {
  const base = { label: "", active: true, startsAt: null, expiresAt: null, maxUsesTotal: null, maxUsesPerUser: null, appliesToShipping: "domestic_standard" as const };
  const [flat, pct] = convertCoupons([
    { ...base, code: "WELCOME50", type: "flat", value: 50, minOrder: 499 },
    { ...base, code: "TALES10", type: "pct", value: 10, minOrder: 0 },
  ], 118);
  assert.equal(flat.value, 1);
  assert.equal(flat.minOrder, 5);
  assert.equal(pct.value, 10);
  assert.equal(pct.minOrder, 0);
});

test("rupee amounts in text are rewritten", () => {
  assert.equal(convertText("Free shipping in India on orders over ₹999", 118, "£"), "Free shipping in India on orders over £9");
  assert.equal(convertText("Save Rs. 1,180 today, or INR 236", 118, "£"), "Save £10 today, or £2");
  assert.equal(convertText("Malayalam & English books delivered worldwide", 118, "£"), "Malayalam & English books delivered worldwide");
});

test("rupee prices in code show in the shop currency", () => {
  assert.equal(fromInr(595, "INR"), 595);
  assert.equal(fromInr(595, "GBP"), 5.99);
  assert.equal(fromInr(595, "EUR"), null);
});
