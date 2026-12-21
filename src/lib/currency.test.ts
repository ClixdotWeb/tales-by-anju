import { test } from "node:test";
import assert from "node:assert/strict";
import { SHOP_CURRENCIES, formatMinor, formatMoney, fromMinor, normalizeCurrency, roundMoney, toMinor } from "./currency.ts";
import { SHOP_CURRENCIES as SERVER_LIST } from "./server/stripeConfig.ts";

test("the client and server currency lists are the same", () => assert.deepEqual([...SHOP_CURRENCIES], [...SERVER_LIST]));
test("minor units are exact integers", () => {
  assert.equal(toMinor(12.99), 1299);
  assert.equal(toMinor(0.1 + 0.2), 30);
  assert.equal(toMinor(450), 45000);
  assert.equal(fromMinor(1299), 12.99);
  assert.equal(roundMoney(12.999), 13);
});
test("formatting in each currency, no conversion", () => {
  assert.equal(formatMoney(12.5, "GBP"), "£12.50");
  assert.equal(formatMoney(450, "INR"), "₹450");
  assert.equal(formatMoney(450.5, "INR"), "₹450.50");
  assert.equal(formatMinor(1999, "EUR"), "€19.99");
  assert.match(formatMoney(20, "CAD"), /^(CA)?\$20\.00$/);
});
test("unknown currencies fall back to INR", () => assert.equal(normalizeCurrency("xyz"), "INR"));
