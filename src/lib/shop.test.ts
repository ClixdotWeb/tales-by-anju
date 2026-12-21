import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canTransition, isPaidState, trackingUrl, hasControlChars, opsMetrics, csvCell, cartReminderDue, mergeCarts, RETURN_TRANSITIONS, returnDeadline, returnWindowDays, zoneOf, rateFor, bookWeight, normalizeShipping, filterOrders, netMinor, revenueByCurrency, couponDiscount, couponDiscountMinor, couponProblem, priceOrder, countsAsRevenue, normalizeCoupon, shippingAfterCoupon, shippingMethods, stockStatus, toPublicCoupon,
  DEFAULT_COUPONS, DEFAULT_SHIPPING, type Coupon,
} from "./shop.ts";

const pct: Coupon = normalizeCoupon({ code: "TALES10", label: "", type: "pct", value: 10, active: true });
const flat: Coupon = normalizeCoupon({ code: "WELCOME50", label: "", type: "flat", value: 50, active: true });
const ship: Coupon = normalizeCoupon({ code: "FREESHIP", label: "", type: "ship", value: 0, active: true });

test("percentage coupon is exact to the penny/paisa", () => {
  assert.equal(couponDiscount(pct, 499), 49.9);
  assert.equal(couponDiscount(pct, 12.99), 1.3); // 129.9 minor -> 130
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
  const free = DEFAULT_SHIPPING.india.std.freeOver!;
  const below = shippingMethods("India", free - 1);
  const at = shippingMethods("India", free);
  assert.equal(below.find((m) => m.id === "std")!.price, DEFAULT_SHIPPING.india.std.base);
  assert.equal(at.find((m) => m.id === "std")!.price, 0);
  assert.equal(at.find((m) => m.id === "exp")!.price, DEFAULT_SHIPPING.india.exp!.base);
});
test("each zone has its own rates; unknown countries use rest-of-world", () => {
  assert.equal(zoneOf("Germany"), "europe");
  assert.equal(zoneOf("Canada"), "canada");
  assert.equal(zoneOf("United Kingdom"), "uk");
  assert.equal(zoneOf("Japan"), "world");
  assert.equal(shippingMethods("United Kingdom", 100)[0].price, DEFAULT_SHIPPING.uk.std.base);
  assert.equal(shippingMethods("France", 100)[0].price, DEFAULT_SHIPPING.europe.std.base);
  assert.equal(shippingMethods("Japan", 100)[1].price, DEFAULT_SHIPPING.world.exp!.base);
  assert.equal(shippingMethods("india", 100)[0].price, DEFAULT_SHIPPING.world.std.base, "country match is case-sensitive; the checkout dropdown always sends the exact name");
});
test("weight: first 500 g at the base price, each further 500 g adds the extra", () => {
  const r = DEFAULT_SHIPPING.canada.std;
  assert.equal(rateFor(r, 400), r.base);
  assert.equal(rateFor(r, 500), r.base);
  assert.equal(rateFor(r, 501), r.base + r.perExtra500g);
  assert.equal(rateFor(r, 1500), r.base + 2 * r.perExtra500g);
  assert.equal(shippingMethods("Canada", 10, DEFAULT_SHIPPING, 1200)[0].price, r.base + 2 * r.perExtra500g);
  assert.equal(bookWeight({ format: "Paperback" }), 400);
  assert.equal(bookWeight({ format: "Hardcover" }), 700);
  assert.equal(bookWeight({ format: "eBook", weightGrams: 300 }), 0);
  assert.equal(bookWeight({ format: "Paperback", weightGrams: 250 }), 250);
  const two = priceOrder({ lines: [{ price: 10, qty: 3, grams: 400 }], country: "Canada", methodId: "std" });
  assert.equal(two.amounts.shipping, Math.round((r.base + 2 * r.perExtra500g) * 100), "3 × 400 g = 1200 g");
});
test("shipping settings saved before zones keep their prices", () => {
  const old = { freeThreshold: 999, inStd: 49, inExp: 129, ukStd: 899, ukExp: 1499, intlStd: 1199, intlExp: 1999 };
  const z = normalizeShipping(old);
  assert.deepEqual([z.india.std.base, z.india.std.freeOver, z.india.exp!.base, z.uk.std.base, z.europe.exp!.base, z.canada.std.base, z.world.std.base], [49, 999, 129, 899, 1999, 1199, 1199]);
  assert.equal(z.uk.std.perExtra500g, 0);
  assert.deepEqual(normalizeShipping(DEFAULT_SHIPPING), DEFAULT_SHIPPING);
  assert.deepEqual(normalizeShipping(null), DEFAULT_SHIPPING);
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

test("coupons saved before the rules existed get safe defaults", () => {
  const old = normalizeCoupon({ code: "FREESHIP", label: "Free shipping", type: "ship", value: 0, active: true });
  assert.deepEqual([old.minOrder, old.startsAt, old.expiresAt, old.maxUsesTotal, old.maxUsesPerUser, old.appliesToShipping], [0, null, null, null, null, "domestic_standard"]);
  assert.equal(normalizeCoupon({ code: "X", appliesToShipping: "everything" as never }).appliesToShipping, "domestic_standard");
  assert.equal(normalizeCoupon({ code: "X", maxUsesTotal: 0 }).maxUsesTotal, null);
});
test("minimum order, dates and usage limits are enforced", () => {
  const now = new Date("2027-01-15T12:00:00Z");
  const c = normalizeCoupon({ ...pct, minOrder: 500, startsAt: "2027-01-10T00:00:00Z", expiresAt: "2027-01-20T00:00:00Z", maxUsesTotal: 3, maxUsesPerUser: 1 });
  assert.equal(couponProblem(c, { subtotal: 600, now }), null);
  assert.match(couponProblem(c, { subtotal: 499, now })!, /at least 500\.00/);
  assert.match(couponProblem(c, { subtotal: 600, now: new Date("2027-01-09T00:00:00Z") })!, /isn't active yet/);
  assert.match(couponProblem(c, { subtotal: 600, now: new Date("2027-01-21T00:00:00Z") })!, /expired/);
  assert.match(couponProblem(c, { subtotal: 600, now, usedTotal: 3 })!, /used up/);
  assert.match(couponProblem(c, { subtotal: 600, now, usedByUser: 1 })!, /already used/);
  assert.match(couponProblem({ ...c, active: false }, { subtotal: 600, now })!, /isn't valid/);
  assert.match(couponProblem(null, { subtotal: 600 })!, /isn't valid/);
  assert.equal(couponDiscount(c, 499), 0, "no discount below the minimum");
});
test("FREESHIP never waives international express", () => {
  const freeship = DEFAULT_COUPONS.find((c) => c.code === "FREESHIP")!;
  assert.equal(shippingAfterCoupon(freeship, "India", "std", 49), 0);
  assert.equal(shippingAfterCoupon(freeship, "India", "exp", 129), 129);
  assert.equal(shippingAfterCoupon(freeship, "United Kingdom", "std", 899), 899);
  assert.equal(shippingAfterCoupon(freeship, "United Kingdom", "exp", 1499), 1499);
  for (const scope of ["domestic_standard", "domestic_all", "all_standard"] as const)
    for (const country of ["United Kingdom", "Canada", "Other"])
      assert.equal(shippingAfterCoupon({ type: "ship", appliesToShipping: scope }, country, "exp", 1999), 1999, `${scope} ${country}`);
  assert.equal(shippingAfterCoupon({ type: "ship", appliesToShipping: "domestic_all" }, "India", "exp", 129), 0);
  assert.equal(shippingAfterCoupon({ type: "ship", appliesToShipping: "all_standard" }, "Canada", "std", 1199), 0);
  assert.equal(shippingAfterCoupon(pct, "India", "std", 49), 49, "money-off coupons don't touch shipping");
});
test("what the shopper is told about a coupon leaves out its limits", () => {
  assert.deepEqual(Object.keys(toPublicCoupon(normalizeCoupon({ ...pct, maxUsesTotal: 5 }))).sort(), ["appliesToShipping", "code", "label", "minOrder", "type", "value"]);
});

test("order status can only move along the allowed path", () => {
  for (const [from, to] of [["Confirmed", "Packed"], ["Packed", "Shipped"], ["Shipped", "Out for delivery"], ["Out for delivery", "Delivered"], ["Shipped", "Delivered"], ["Placed", "Cancelled"], ["Confirmed", "Cancelled"], ["Packed", "Cancelled"], ["Cancelled", "Confirmed"]])
    assert.equal(canTransition(from, to), true, `${from} → ${to}`);
  for (const [from, to] of [["Placed", "Confirmed"], ["Placed", "Packed"], ["Placed", "Delivered"], ["Shipped", "Cancelled"], ["Out for delivery", "Cancelled"], ["Delivered", "Cancelled"], ["Cancelled", "Placed"], ["Shipped", "Packed"], ["Placed", "Placed"], ["Nope", "Placed"]])
    assert.equal(canTransition(from, to), false, `${from} → ${to}`);
  assert.equal(isPaidState("paid"), true);
  assert.equal(isPaidState("partially_refunded"), true);
  assert.equal(isPaidState("pending"), false);
  assert.equal(isPaidState("refunded"), false);
});

test("order amounts are integer minor units computed from catalogue prices", () => {
  const r = priceOrder({ lines: [{ price: 12.99, qty: 2, grams: 150 }, { price: 5.5, qty: 1, grams: 150 }], coupon: pct, country: "India", methodId: "std" });
  assert.deepEqual(r.amounts, { subtotal: 3148, discount: 315, shipping: 4900, tax: 0, total: 3148 - 315 + 4900 });
  for (const v of Object.values(r.amounts)) assert.ok(Number.isInteger(v));
  const free = priceOrder({ lines: [{ price: 999, qty: 1 }], country: "India", methodId: "std" });
  assert.equal(free.amounts.shipping, 0, "free standard shipping at the threshold");
  const digital = priceOrder({ lines: [{ price: 10, qty: 1 }], country: "Canada", methodId: "exp", allDigital: true });
  assert.equal(digital.amounts.shipping, 0);
  const shipCoupon = priceOrder({ lines: [{ price: 10, qty: 1 }], coupon: ship, country: "India", methodId: "std" });
  assert.equal(shipCoupon.amounts.shipping, 0);
  assert.equal(shipCoupon.shippingBeforeCoupon, 4900);
  assert.equal(couponDiscountMinor(flat, 3000), 3000, "flat discount never exceeds the subtotal");
});

test("revenue is paid money minus refunds, per currency", () => {
  const orders = [
    { status: "Delivered", paymentStatus: "paid", total: 10, totalMinor: 1000, amountRefundedMinor: 0, currency: "GBP" },
    { status: "Delivered", paymentStatus: "partially_refunded", total: 20, totalMinor: 2000, amountRefundedMinor: 500, currency: "GBP" },
    { status: "Cancelled", paymentStatus: "refunded", total: 30, totalMinor: 3000, amountRefundedMinor: 3000, currency: "GBP" },
    { status: "Placed", paymentStatus: "pending", total: 40, totalMinor: 4000, currency: "GBP" },
    { status: "Confirmed", paymentStatus: "paid", total: 50, totalMinor: 5000, currency: "EUR" },
  ];
  assert.equal(netMinor(orders[1]), 1500);
  assert.equal(netMinor(orders[2]), 0);
  assert.deepEqual(revenueByCurrency(orders), { GBP: { netMinor: 2500, orders: 2, refundedMinor: 500 }, EUR: { netMinor: 5000, orders: 1, refundedMinor: 0 } });
});
test("admin order filters", () => {
  const mk = (id: string, email: string, status: string, paymentStatus: string, createdAt: string) => ({ id, email, status, paymentStatus, createdAt, address: { name: "Meera" } });
  const list = [mk("TBA-AAA", "a@x.com", "Confirmed", "paid", "2027-01-05T10:00:00Z"), mk("TBA-BBB", "b@x.com", "Placed", "pending", "2027-01-10T10:00:00Z")];
  assert.deepEqual(filterOrders(list, { q: "bbb" }).map((o) => o.id), ["TBA-BBB"]);
  assert.deepEqual(filterOrders(list, { q: "A@X" }).map((o) => o.id), ["TBA-AAA"]);
  assert.deepEqual(filterOrders(list, { payment: "pending" }).map((o) => o.id), ["TBA-BBB"]);
  assert.deepEqual(filterOrders(list, { status: "Confirmed" }).map((o) => o.id), ["TBA-AAA"]);
  assert.deepEqual(filterOrders(list, { from: "2027-01-06" }).map((o) => o.id), ["TBA-BBB"]);
  assert.deepEqual(filterOrders(list, { to: "2027-01-05" }).map((o) => o.id), ["TBA-AAA"]);
});

test("tracking links per carrier", () => {
  assert.equal(trackingUrl("DHL", " 123 456 "), "https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id=123%20456");
  assert.equal(trackingUrl("FedEx", "7777"), "https://www.fedex.com/fedextrack/?trknbr=7777");
  assert.match(trackingUrl("Aramex", "A1")!, /aramex\.com.*ShipmentNumber=A1$/);
  assert.equal(trackingUrl("India Post", "EE123456789IN"), "https://t.17track.net/en#nums=EE123456789IN");
  assert.equal(trackingUrl("Other", "X1", "https://courier.example/t/X1"), "https://courier.example/t/X1");
  assert.equal(trackingUrl("Other", "X1", "javascript:alert(1)"), "https://t.17track.net/en#nums=X1", "only https custom links");
  assert.equal(trackingUrl("DHL", "  "), null);
});

test("failed deliveries and returns to origin", () => {
  for (const [from, to] of [["Shipped", "Delivery failed"], ["Out for delivery", "Delivery failed"], ["Delivery failed", "Out for delivery"], ["Delivery failed", "Delivered"], ["Delivery failed", "Returned to origin"], ["Shipped", "Returned to origin"]])
    assert.equal(canTransition(from, to), true, `${from} → ${to}`);
  for (const [from, to] of [["Returned to origin", "Delivered"], ["Returned to origin", "Confirmed"], ["Packed", "Delivery failed"], ["Delivered", "Delivery failed"], ["Delivery failed", "Cancelled"]])
    assert.equal(canTransition(from, to), false, `${from} → ${to}`);
});

test("returns: window from delivery, steps in order", () => {
  assert.equal(returnWindowDays({}), 7);
  assert.equal(returnWindowDays({ RETURN_WINDOW_DAYS: "14" }), 14);
  assert.equal(returnWindowDays({ RETURN_WINDOW_DAYS: "-1" }), 7);
  assert.equal(returnDeadline({ deliveredAt: "2027-01-01T00:00:00Z", createdAt: "2026-12-20T00:00:00Z" }, 7).toISOString(), "2027-01-08T00:00:00.000Z");
  assert.equal(returnDeadline({ deliveredAt: null, createdAt: "2026-12-01T00:00:00Z" }, 7).toISOString(), "2026-12-31T00:00:00.000Z");
  assert.deepEqual(RETURN_TRANSITIONS.Requested, ["Approved", "Rejected"]);
  assert.deepEqual(RETURN_TRANSITIONS.Approved, ["Received"]);
  assert.deepEqual(RETURN_TRANSITIONS.Rejected, []);
});

test("merging carts on login: union, larger quantity, capped", () => {
  assert.deepEqual(mergeCarts([{ id: "a", qty: 2 }, { id: "b", qty: 1 }], [{ id: "b", qty: 3 }, { id: "c", qty: 1 }]), [{ id: "a", qty: 2 }, { id: "b", qty: 3 }, { id: "c", qty: 1 }]);
  assert.deepEqual(mergeCarts([{ id: "a", qty: 2 }], [{ id: "a", qty: 2 }]), [{ id: "a", qty: 2 }], "logging in again doesn't double");
  assert.deepEqual(mergeCarts([], [{ id: "a", qty: 500 }, { id: "", qty: 1 }]), [{ id: "a", qty: 99 }]);
  assert.equal(mergeCarts([], Array.from({ length: 80 }, (_, i) => ({ id: `b${i}`, qty: 1 }))).length, 50);
});

test("abandoned cart reminder: once, after 24 h, only with consent", () => {
  const now = new Date("2027-01-10T12:00:00Z");
  const base = { updatedAt: new Date("2027-01-09T11:00:00Z"), remindedAt: null, lines: 2, consent: true, orderedSince: false };
  assert.equal(cartReminderDue(base, now), true);
  assert.equal(cartReminderDue({ ...base, updatedAt: new Date("2027-01-09T13:00:00Z") }, now), false, "under 24 h");
  assert.equal(cartReminderDue({ ...base, consent: false }, now), false);
  assert.equal(cartReminderDue({ ...base, remindedAt: new Date() }, now), false, "only once");
  assert.equal(cartReminderDue({ ...base, lines: 0 }, now), false);
  assert.equal(cartReminderDue({ ...base, orderedSince: true }, now), false);
  assert.equal(cartReminderDue({ ...base, updatedAt: new Date("2027-01-01T00:00:00Z") }, now), false, "too old");
});

test("returns % and RTO %", () => {
  const o = (status: string, amountRefundedMinor = 0, currency = "GBP") => ({ status, amountRefundedMinor, currency });
  const m = opsMetrics([o("Delivered"), o("Delivered"), o("Delivered", 500), o("Delivered"), o("Returned to origin"), o("Shipped"), o("Confirmed"), o("Cancelled", 2000, "EUR")], [{ status: "Requested" }]);
  assert.equal(m.delivered, 4);
  assert.equal(m.shipped, 6);
  assert.equal(m.returnsPct, 25);
  assert.equal(m.rtoPct, 16.7);
  assert.deepEqual(m.refundedMinor, { GBP: 500, EUR: 2000 });
  assert.equal(opsMetrics([], []).returnsPct, 0);
});
test("CSV cells are quoted and can't run spreadsheet formulas", () => {
  assert.equal(csvCell('He said "hi"'), '"He said ""hi"""');
  assert.equal(csvCell("=HYPERLINK(1)"), `"'=HYPERLINK(1)"`);
  assert.equal(csvCell("+44 7341"), `"'+44 7341"`);
  assert.equal(csvCell(null), '""');
});

test("control characters are caught, line breaks and Malayalam are fine", () => {
  assert.equal(hasControlChars("Pro\u0000be"), true);
  assert.equal(hasControlChars("bell\u0007"), true);
  assert.equal(hasControlChars("line one\nline two\tindented\r\n"), false);
  assert.equal(hasControlChars("രണ്ടാമൂഴം"), false);
});
