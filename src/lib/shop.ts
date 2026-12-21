/**
 * Shop rules shared by the browser and the server (no "use client" here, so server code can
 * recompute prices with exactly the same logic the checkout shows).
 */

export type Coupon = { code: string; label: string; type: "pct" | "flat" | "ship"; value: number; active: boolean };
export const DEFAULT_COUPONS: Coupon[] = [
  { code: "TALES10", label: "10% off your order", type: "pct", value: 10, active: true },
  { code: "WELCOME50", label: "₹50 off", type: "flat", value: 50, active: true },
  { code: "FREESHIP", label: "Free shipping", type: "ship", value: 0, active: true },
];

export type ShippingRates = { freeThreshold: number; inStd: number; inExp: number; ukStd: number; ukExp: number; intlStd: number; intlExp: number };
export const DEFAULT_SHIPPING: ShippingRates = { freeThreshold: 999, inStd: 49, inExp: 129, ukStd: 899, ukExp: 1499, intlStd: 1199, intlExp: 1999 };

export type SiteContent = { announcements: string[]; heroTitle: string; heroSubtitle: string };
export const DEFAULT_CONTENT: SiteContent = {
  announcements: [
    "Malayalam & English books delivered worldwide",
    "Free shipping in India on orders over ₹999",
    "Welcome to Tales by Anju: use TALES10 for 10% off your first order",
  ],
  heroTitle: "Find the book you've been longing to read.",
  heroSubtitle: "Malayalam & English books, hand-picked in Kochi and delivered worldwide.",
};

export type ReturnStatus = "Requested" | "Approved" | "Rejected" | "Refunded";
export type ReturnRequest = { id: string; orderId: string; email: string; reason: string; status: ReturnStatus; createdAt: string };
export type EnquiryStatus = "New" | "Read" | "Replied";
export type Enquiry = { id: string; name: string; email: string; topic: string; message: string; status: EnquiryStatus; createdAt: string };

/** A pre-book request. "featured" = from a featured book card, "general" = the "Pre-book Your Favorites" form. */
export type PreBookType = "featured" | "general";
export const PREBOOK_STATUSES = ["New", "Contacted", "Arrived", "Ready to ship", "Fulfilled", "Cancelled"] as const;
export type PreBookStatus = (typeof PREBOOK_STATUSES)[number];
export type PreBookLine = { title: string; author?: string; qty: number };
export type PreBooking = {
  id: string;
  type: PreBookType;
  name: string;
  email: string;
  phone?: string;
  books: PreBookLine[];
  /** Total copies across all books. */
  quantity: number;
  notes?: string;
  status: PreBookStatus;
  createdAt: string;
};
export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
/** `status` and `verified` come from the reviews table columns. Only approved reviews are ever sent to visitors. */
export type Review = { id: string; bookId: string; name: string; rating: number; text: string; date: string; status?: ReviewStatus; verified?: boolean };
export type Customer = { name: string; email: string; createdAt: string };

export type ShippingMethod = { id: string; label: string; eta: string; price: number };
export function shippingMethods(country: string, subtotal: number, r: ShippingRates = DEFAULT_SHIPPING): ShippingMethod[] {
  if (country === "India")
    return [
      { id: "std", label: "Standard (India Post / courier)", eta: "3–6 business days", price: subtotal >= r.freeThreshold ? 0 : r.inStd },
      { id: "exp", label: "Express courier", eta: "1–3 business days", price: r.inExp },
    ];
  if (country === "United Kingdom")
    return [
      { id: "std", label: "International Standard (UK)", eta: "7–12 business days", price: r.ukStd },
      { id: "exp", label: "International Express (UK)", eta: "4–6 business days", price: r.ukExp },
    ];
  return [
    { id: "std", label: "International Standard", eta: "8–14 business days", price: r.intlStd },
    { id: "exp", label: "International Express", eta: "5–8 business days", price: r.intlExp },
  ];
}

/** Discount in ₹ for a coupon on a subtotal. Free-shipping coupons give 0 here and waive shipping instead. */
export function couponDiscount(c: Coupon | null | undefined, subtotal: number) {
  if (!c || !c.active) return 0;
  if (c.type === "pct") return Math.round((subtotal * c.value) / 100);
  if (c.type === "flat") return Math.min(c.value, subtotal);
  return 0;
}

export function deliveryEstimate(input: string) {
  const v = input.trim();
  if (/^\d{6}$/.test(v)) {
    if (/^6[7-9]/.test(v)) return "Kerala: delivered in 2–3 business days";
    return "India: delivered in 4–6 business days";
  }
  if (/^[A-Za-z]{1,2}\d/.test(v)) return "United Kingdom: delivered in 7–12 business days";
  if (v.length > 1) return "International: delivered in 8–14 business days";
  return null;
}

/** Revenue and sales figures count only orders whose payment a gateway has confirmed (never "pending" ones). */
export function countsAsRevenue(o: { status: string; paymentStatus?: string }) {
  return o.status !== "Cancelled" && (o.paymentStatus === "paid" || o.paymentStatus === "partially_refunded");
}

/** Stock and status after a stock change, keeping pre-orders as they are. */
export function stockStatus(b: { status: "in_stock" | "preorder" | "out_of_stock" }, stock: number) {
  if (b.status === "preorder") return b.status;
  return stock > 0 ? "in_stock" : "out_of_stock";
}
