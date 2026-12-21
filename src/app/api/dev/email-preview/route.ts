import { NextResponse } from "next/server";
import type { Order } from "@/lib/types";
import type { Enquiry, PreBooking, ReturnRequest } from "@/lib/shop";
import {
  enquiryCustomerEmail, enquiryShopEmail, orderEmail, orderShopEmail, prebookCustomerEmail, prebookShopEmail,
  prebookStatusEmail, returnEmail, returnShopEmail, welcomeEmail, refundEmail, reviewRequestEmail, cartReminderEmail, paymentIssueShopEmail, type Email,
} from "@/lib/server/emailTemplates";

/**
 * Development only: renders each email with sample data so the design can be checked in a browser.
 *   /api/dev/email-preview                    → list of all emails
 *   /api/dev/email-preview?type=order-placed  → the HTML email
 *   ...&format=text                           → its plain-text version
 * Returns 404 in production.
 */
export const dynamic = "force-dynamic";

const now = new Date().toISOString();
const order: Order = {
  id: "TBA-PREVIEW1",
  createdAt: now,
  email: "meera@example.com",
  items: [
    { id: "b1", title: "Randamoozham (The Second Turn)", qty: 1, price: 499 },
    { id: "b2", title: "Aarachar", qty: 2, price: 350 },
  ],
  subtotal: 1199,
  discount: 120,
  shipping: 0,
  total: 1079,
  currency: "INR",
  paymentMethod: "UPI (test) meera@okbank",
  shippingMethod: "Standard (India Post / courier) (3–6 business days)",
  address: { name: "Meera Pillai", phone: "+91 98765 43210", line1: "12 Marine Drive", line2: "Near the boat jetty", city: "Kochi", state: "Kerala", postcode: "682031", country: "India" },
  status: "Placed",
  notes: "Please gift wrap the second copy of Aarachar.\nThank you!",
} as Order;

const enquiry: Enquiry = {
  id: "en-1", name: "Vinod Kumar", email: "vinod@example.com", topic: "Order question",
  message: "Hi! Do you ship signed copies to Dubai?\nI'd like two for a birthday next month. <b>Thanks</b>", status: "New", createdAt: now,
};
const prebook: PreBooking = {
  id: "PB-PREVIEW1", type: "general", name: "Asha Menon", email: "asha@example.com", phone: "+44 7700 900123",
  books: [
    { title: "Khasakkinte Itihasam", author: "O. V. Vijayan", qty: 1 },
    { title: "Long Walk to Freedom", author: "Nelson Mandela", qty: 2 },
  ],
  quantity: 3, notes: "Malayalam edition please, hardcover if possible.", status: "New", createdAt: now,
};
const featured: PreBooking = { ...prebook, id: "PB-PREVIEW2", type: "featured", phone: undefined, notes: undefined, books: [{ title: "The Discovery of India", author: "Jawaharlal Nehru", qty: 1 }], quantity: 1 };
const ret: ReturnRequest = { id: "RET-PREVIEW1", orderId: order.id, email: order.email, reason: "One copy arrived with a torn cover.", status: "Requested", createdAt: now };

const EMAILS: Record<string, { label: string; make: () => Email | null }> = {
  "order-placed": { label: "Order received (customer)", make: () => orderEmail("Placed", order) },
  "order-confirmed": { label: "Payment received, order confirmed (customer)", make: () => orderEmail("Confirmed", { ...order, status: "Confirmed" }) },
  "order-shipped": { label: "Order shipped with tracking (customer)", make: () => orderEmail("Shipped", { ...order, status: "Shipped", tracking: { carrier: "DHL", number: "1234567890", url: "https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id=1234567890" } }) },
  "order-out-for-delivery": { label: "Out for delivery (customer)", make: () => orderEmail("Out for delivery", { ...order, status: "Out for delivery" }) },
  "order-delivery-failed": { label: "Delivery failed (customer)", make: () => orderEmail("Delivery failed", { ...order, status: "Delivery failed" }) },
  "order-rto": { label: "Returned to us (customer)", make: () => orderEmail("Returned to origin", { ...order, status: "Returned to origin" }) },
  "refund-processed": { label: "Refund processed (customer)", make: () => refundEmail(order, 35000, false) },
  "return-received": { label: "Return received (customer)", make: () => returnEmail("Received", { ...ret, status: "Received" }, order.address.name) },
  "review-request": { label: "Review request (customer)", make: () => reviewRequestEmail(order, [{ title: "Aarachar", url: "https://example.com/book/aarachar" }]) },
  "cart-reminder": { label: "Abandoned cart (customer)", make: () => cartReminderEmail("Meera Pillai", [{ title: "Aarachar", qty: 2 }], "https://example.com/cart", "https://example.com/unsubscribe?e=x&t=y") },
  "payment-issue-shop": { label: "Payment issue (shop)", make: () => paymentIssueShopEmail(order.id, "Payment NOT accepted: amount doesn't match.") },
  "order-delivered": { label: "Order delivered (customer)", make: () => orderEmail("Delivered", { ...order, status: "Delivered" }) },
  "order-cancelled": { label: "Order cancelled (customer)", make: () => orderEmail("Cancelled", { ...order, status: "Cancelled" }) },
  "order-shop": { label: "New order (shop)", make: () => orderShopEmail(order) },
  "enquiry-customer": { label: "We got your message (customer)", make: () => enquiryCustomerEmail(enquiry) },
  "enquiry-shop": { label: "New enquiry (shop)", make: () => enquiryShopEmail(enquiry) },
  "prebook-customer": { label: "Pre-booking received (customer)", make: () => prebookCustomerEmail(prebook) },
  "prebook-shop": { label: "New pre-book, general (shop)", make: () => prebookShopEmail(prebook) },
  "prebook-shop-featured": { label: "New pre-book, featured (shop)", make: () => prebookShopEmail(featured) },
  "prebook-arrived": { label: "Pre-book arrived (customer)", make: () => prebookStatusEmail(prebook, "Arrived") },
  "prebook-ready": { label: "Pre-book ready to ship (customer)", make: () => prebookStatusEmail(featured, "Ready to ship") },
  welcome: { label: "Welcome after sign-up (customer)", make: () => welcomeEmail({ name: "Meera Pillai", email: "meera@example.com" }) },
  "return-requested": { label: "Return request received (customer)", make: () => returnEmail("Requested", ret, "Meera Pillai") },
  "return-approved": { label: "Return approved (customer)", make: () => returnEmail("Approved", { ...ret, status: "Approved" }, "Meera Pillai") },
  "return-rejected": { label: "Return rejected (customer)", make: () => returnEmail("Rejected", { ...ret, status: "Rejected" }, "Meera Pillai") },
  "return-shop": { label: "Return requested (shop)", make: () => returnShopEmail(ret) },
};

export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const type = q.get("type");

  if (!type) {
    const rows = Object.entries(EMAILS)
      .map(([k, v]) => `<li><a href="?type=${k}">${v.label}</a> · <a href="?type=${k}&format=text">text</a></li>`)
      .join("");
    return new NextResponse(`<!doctype html><meta charset="utf-8"><title>Email previews</title><body style="font:15px/1.8 system-ui;padding:24px"><h1>Email previews</h1><ul>${rows}</ul></body>`, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const e = EMAILS[type]?.make();
  if (!e) return new NextResponse(`Unknown type "${type}". Open /api/dev/email-preview for the list.`, { status: 404 });
  if (q.get("format") === "text") return new NextResponse(`Subject: ${e.subject}\n\n${e.text}`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new NextResponse(e.html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
