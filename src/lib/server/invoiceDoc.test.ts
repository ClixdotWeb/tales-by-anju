import { test } from "node:test";
import assert from "node:assert/strict";
import { creditNoteDataFor, invoiceDataFor, invoiceNumber, printable, renderInvoicePdf } from "./invoiceDoc.ts";

const order = {
  id: "TBA-ABCDEFGH", createdAt: "2027-01-05T10:00:00Z", email: "c@example.com", currency: "GBP", paymentMethod: "", status: "Confirmed", shippingMethod: "Std",
  address: { name: "Meera K", phone: "1", line1: "1 High St", line2: "", city: "Leeds", state: "W Yorks", postcode: "LS1 1AA", country: "United Kingdom" },
  items: [{ id: "b1", title: "Goat Days", qty: 2, price: 12.99 }, { id: "b2", title: "രണ്ടാമൂഴം", qty: 1, price: 5 }],
  subtotal: 30.98, discount: 0, shipping: 4.5, total: 35.48, totalMinor: 3548, taxMinor: 0, paymentRef: "pi_1",
  amounts: { subtotal: 3098, discount: 0, shipping: 450, tax: 0, total: 3548 },
} as never;
const seller = { legalName: "", name: "Tales by Anju", registeredAddress: "", address: "Kochi, India", gstin: "", email: "shop@example.com" };

test("invoice numbers are sequential per kind and year", () => {
  assert.equal(invoiceNumber("invoice", 2027, 1), "INV-2027-000001");
  assert.equal(invoiceNumber("credit_note", 2027, 42), "CN-2027-000042");
});
test("only printable characters reach the PDF font", () => {
  assert.equal(printable("Café ₹500"), "Cafe 500");
  assert.equal(printable("രണ്ടാമൂഴം"), "");
});
test("invoice data is frozen from the order, with HSN 4901 and the totals that were paid", () => {
  const d = invoiceDataFor(order, seller, true);
  assert.equal(d.seller.name, "Tales by Anju");
  assert.deepEqual(d.lines.map((l) => [l.hsn, l.qty, l.unitMinor, l.totalMinor]), [["4901", 2, 1299, 2598], ["4901", 1, 500, 500]]);
  assert.equal(d.totalMinor, 3548);
  assert.equal(d.taxNote, "Prices include all applicable taxes.");
  const cn = creditNoteDataFor(d, 1000, "Damaged copy");
  assert.equal(cn.totalMinor, 1000);
  assert.equal(cn.reason, "Damaged copy");
});
test("the PDF renders, even with titles the font can't print", async () => {
  const bytes = await renderInvoicePdf(invoiceDataFor(order, seller, true), { number: "INV-2027-000001", kind: "invoice", issuedAt: new Date("2027-01-05"), currency: "GBP" });
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
  assert.ok(bytes.length > 1000);
});
