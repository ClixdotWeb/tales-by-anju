/**
 * Shop rules shared by the browser and the server (no "use client" here, so server code can
 * recompute prices with exactly the same logic the checkout shows).
 */

/**
 * Which shipping a free-shipping coupon waives. Never international express: that costs the shop the most.
 * "Domestic" is DOMESTIC_COUNTRY until the market decision is made.
 */
export const SHIP_SCOPES = ["domestic_standard", "domestic_all", "all_standard"] as const;
export type ShipScope = (typeof SHIP_SCOPES)[number];
export const DOMESTIC_COUNTRY = "India";

export type Coupon = {
  code: string;
  label: string;
  type: "pct" | "flat" | "ship";
  value: number;
  active: boolean;
  /** Smallest cart subtotal (before discount) the code works on. 0 = any. */
  minOrder: number;
  /** ISO dates; null = no limit. */
  startsAt: string | null;
  expiresAt: string | null;
  /** Uses across all customers / per customer email. null = unlimited. Cancelled orders don't count. */
  maxUsesTotal: number | null;
  maxUsesPerUser: number | null;
  /** Free-shipping coupons only. */
  appliesToShipping: ShipScope;
};
/** What a shopper learns about a code after the server has checked it (never the list of codes). */
export type PublicCoupon = Pick<Coupon, "code" | "label" | "type" | "value" | "minOrder" | "appliesToShipping">;
export const toPublicCoupon = (c: Coupon): PublicCoupon => ({ code: c.code, label: c.label, type: c.type, value: c.value, minOrder: c.minOrder, appliesToShipping: c.appliesToShipping });

/** Fills in the rule fields for coupons saved before they existed (no limits, domestic standard shipping only). */
export function normalizeCoupon(c: Partial<Coupon> & Pick<Coupon, "code">): Coupon {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : null);
  return {
    code: c.code, label: c.label ?? "", type: c.type ?? "pct", value: Number(c.value) || 0, active: !!c.active,
    minOrder: Math.max(0, Math.round(Number(c.minOrder) || 0)),
    startsAt: c.startsAt || null, expiresAt: c.expiresAt || null,
    maxUsesTotal: n(c.maxUsesTotal), maxUsesPerUser: n(c.maxUsesPerUser),
    appliesToShipping: SHIP_SCOPES.includes(c.appliesToShipping as ShipScope) ? (c.appliesToShipping as ShipScope) : "domestic_standard",
  };
}

/** Why a coupon can't be used right now, or null when it can. Checked on the server only. */
export function couponProblem(c: Coupon | null | undefined, ctx: { subtotal: number; now?: Date; usedTotal?: number; usedByUser?: number; format?: (amount: number) => string }): string | null {
  const now = ctx.now ?? new Date();
  if (!c || !c.active) return "That code isn't valid.";
  if (c.startsAt && now < new Date(c.startsAt)) return "That code isn't active yet.";
  if (c.expiresAt && now > new Date(c.expiresAt)) return "That code has expired.";
  if (c.minOrder > 0 && ctx.subtotal < c.minOrder) return `That code needs an order of at least ${(ctx.format ?? ((n) => n.toFixed(2)))(c.minOrder)}.`;
  if (c.maxUsesTotal !== null && (ctx.usedTotal ?? 0) >= c.maxUsesTotal) return "That code has been used up.";
  if (c.maxUsesPerUser !== null && (ctx.usedByUser ?? 0) >= c.maxUsesPerUser) return "You've already used that code.";
  return null;
}

/** Shipping price after a free-shipping coupon, for the chosen country and method. */
export function shippingAfterCoupon(c: Pick<Coupon, "type" | "appliesToShipping"> | null | undefined, country: string, methodId: string, price: number) {
  if (!c || c.type !== "ship") return price;
  const domestic = country === DOMESTIC_COUNTRY, standard = methodId === "std";
  const waived = c.appliesToShipping === "domestic_standard" ? domestic && standard : c.appliesToShipping === "domestic_all" ? domestic : standard;
  return waived ? 0 : price;
}

/** Demo coupons: only seeded into development databases (or production with SEED_DEMO=true). */
export const DEFAULT_COUPONS: Coupon[] = [
  normalizeCoupon({ code: "TALES10", label: "10% off your order", type: "pct", value: 10, active: true }),
  normalizeCoupon({ code: "WELCOME50", label: "50 off your first order", type: "flat", value: 50, active: true, maxUsesPerUser: 1 }),
  normalizeCoupon({ code: "FREESHIP", label: "Free standard shipping in India", type: "ship", value: 0, active: true, appliesToShipping: "domestic_standard" }),
];

export type ShippingRates = { freeThreshold: number; inStd: number; inExp: number; ukStd: number; ukExp: number; intlStd: number; intlExp: number };
export const DEFAULT_SHIPPING: ShippingRates = { freeThreshold: 999, inStd: 49, inExp: 129, ukStd: 899, ukExp: 1499, intlStd: 1199, intlExp: 1999 };

export type SiteContent = { announcements: string[]; heroTitle: string; heroSubtitle: string };
export const DEFAULT_CONTENT: SiteContent = {
  announcements: [
    "Malayalam & English books delivered worldwide",
    "Free standard shipping in India on larger orders",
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

/** Major → minor units (all shop currencies have 2 decimals). Same as toMinor in ./currency. */
const minor = (major: number) => Math.round(Number(major) * 100);

/** Plain-language shipping rates for the policy and product pages, built from the live settings. */
export function shippingRateLines(r: ShippingRates, fmt: (n: number) => string): string[] {
  return [
    `India standard: ${fmt(r.inStd)}, free on orders over ${fmt(r.freeThreshold)} (3–6 business days)`,
    `India express: ${fmt(r.inExp)} (1–3 business days)`,
    `United Kingdom: from ${fmt(r.ukStd)} (7–12 business days)`,
    `Rest of the world: from ${fmt(r.intlStd)} (8–14 business days)`,
  ];
}

/** Money discount in MINOR units for a coupon on a subtotal in minor units. Free-shipping coupons give 0 here. */
export function couponDiscountMinor(c: Pick<Coupon, "type" | "value"> & { active?: boolean; minOrder?: number } | null | undefined, subtotalMinor: number) {
  if (!c || c.active === false || subtotalMinor < minor(c.minOrder ?? 0)) return 0;
  if (c.type === "pct") return Math.round((subtotalMinor * c.value) / 100);
  if (c.type === "flat") return Math.min(minor(c.value), subtotalMinor);
  return 0;
}

export type OrderAmounts = { subtotal: number; discount: number; shipping: number; tax: number; total: number };
/**
 * Every amount of an order in integer MINOR units, from catalogue prices (major units) and settings. The server uses this
 * to create the order and the Stripe session; the checkout page uses it to show the same numbers.
 */
export function priceOrder(input: {
  lines: { price: number; qty: number }[];
  coupon?: (Pick<Coupon, "type" | "value" | "appliesToShipping"> & { active?: boolean; minOrder?: number }) | null;
  country: string;
  methodId: string;
  rates?: ShippingRates;
  allDigital?: boolean;
}): { amounts: OrderAmounts; method: ShippingMethod; shippingBeforeCoupon: number } {
  const subtotal = input.lines.reduce((s, l) => s + minor(l.price) * l.qty, 0);
  const discount = couponDiscountMinor(input.coupon, subtotal);
  const methods = shippingMethods(input.country, (subtotal - discount) / 100, input.rates);
  const method = methods.find((m) => m.id === input.methodId) ?? methods[0];
  const shippingBeforeCoupon = input.allDigital ? 0 : minor(method.price);
  const shipping = input.allDigital ? 0 : minor(shippingAfterCoupon(input.coupon, input.country, method.id, method.price));
  return { amounts: { subtotal, discount, shipping, tax: 0, total: Math.max(0, subtotal - discount + shipping) }, method, shippingBeforeCoupon };
}

/** Discount in major units (display helper). Free-shipping coupons give 0 here and waive shipping instead. */
export function couponDiscount(c: Pick<Coupon, "type" | "value"> & { active?: boolean; minOrder?: number } | null | undefined, subtotal: number) {
  return couponDiscountMinor(c, minor(subtotal)) / 100;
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

/**
 * Order status moves the admin may make.
 *   Placed (awaiting payment) → Confirmed happens ONLY through Stripe's webhook, never by hand.
 *   Confirmed → Packed → Shipped → (Out for delivery) → Delivered; Placed/Confirmed/Packed → Cancelled.
 *   Cancelled → Confirmed reinstates a cancelled order that has been paid (e.g. paid after its payment window), if the
 *   stock is still there.
 */
export const ORDER_TRANSITIONS: Record<string, readonly string[]> = {
  Placed: ["Cancelled"],
  Confirmed: ["Packed", "Cancelled"],
  Packed: ["Shipped", "Cancelled"],
  Shipped: ["Out for delivery", "Delivered", "Delivery failed", "Returned to origin"],
  "Out for delivery": ["Delivered", "Delivery failed"],
  // The courier couldn't deliver: it tries again, delivers, or sends the parcel back to us.
  "Delivery failed": ["Out for delivery", "Delivered", "Returned to origin"],
  // Back with us (RTO): the books go back on the shelf; refund or resend is decided by the shop.
  "Returned to origin": [],
  Delivered: [],
  Cancelled: ["Confirmed"],
};
export const canTransition = (from: string, to: string) => (ORDER_TRANSITIONS[from] ?? []).includes(to);
/** Customers may cancel their own order until it is packed. */
export const CUSTOMER_CANCELLABLE = ["Placed", "Confirmed"] as const;
/** Payment states that let an order be packed, shipped or reinstated. */
export const isPaidState = (p: string | undefined | null) => p === "paid" || p === "partially_refunded";
/** Order statuses in the order a parcel goes through them (for trackers and reports). */
export const ORDER_FLOW = ["Placed", "Confirmed", "Packed", "Shipped", "Out for delivery", "Delivered"] as const;
/** Statuses outside the normal flow. */
export const ORDER_EXCEPTIONS = ["Delivery failed", "Returned to origin", "Cancelled"] as const;
/** Moving into one of these puts the order's tracked stock back on the shelf. */
export const RESTOCKING_STATUSES = ["Cancelled", "Returned to origin"] as const;

/** Revenue and sales figures count only orders whose payment a gateway has confirmed (never "pending" ones). */
export function countsAsRevenue(o: { status: string; paymentStatus?: string }) {
  return o.status !== "Cancelled" && (o.paymentStatus === "paid" || o.paymentStatus === "partially_refunded");
}

type MoneyOrder = { status: string; paymentStatus?: string; total: number; totalMinor?: number; amountRefundedMinor?: number; currency: string };
/** What an order brought in, in minor units: paid amount minus refunds (0 unless it counts as revenue). */
export function netMinor(o: MoneyOrder) {
  if (!countsAsRevenue(o)) return 0;
  return Math.max(0, (o.totalMinor ?? Math.round(o.total * 100)) - (o.amountRefundedMinor ?? 0));
}
/** Net revenue and paid-order count per currency (orders keep the currency they were charged in). */
export function revenueByCurrency(orders: MoneyOrder[]) {
  const m: Record<string, { netMinor: number; orders: number; refundedMinor: number }> = {};
  for (const o of orders) {
    if (!countsAsRevenue(o)) continue;
    const r = (m[o.currency] ??= { netMinor: 0, orders: 0, refundedMinor: 0 });
    r.netMinor += netMinor(o); r.orders++; r.refundedMinor += o.amountRefundedMinor ?? 0;
  }
  return m;
}

/** Admin order list filters. Dates are YYYY-MM-DD (inclusive); `q` matches order id, email or name. */
export type OrderFilter = { q?: string; status?: string; payment?: string; from?: string; to?: string };
export function filterOrders<T extends { id: string; email: string; status: string; paymentStatus?: string; createdAt: string; address: { name: string } }>(orders: T[], f: OrderFilter): T[] {
  const q = f.q?.trim().toLowerCase();
  return orders.filter((o) =>
    (!q || o.id.toLowerCase().includes(q) || o.email.toLowerCase().includes(q) || o.address.name.toLowerCase().includes(q)) &&
    (!f.status || o.status === f.status) &&
    (!f.payment || (o.paymentStatus ?? "pending") === f.payment) &&
    (!f.from || o.createdAt.slice(0, 10) >= f.from) &&
    (!f.to || o.createdAt.slice(0, 10) <= f.to));
}

/* ---------- shipping carriers ---------- */
export const CARRIERS = ["India Post", "DHL", "FedEx", "Aramex", "Other"] as const;
export type Carrier = (typeof CARRIERS)[number];
export type Tracking = { carrier: Carrier; number: string; url: string | null };

/**
 * Tracking page for a parcel. Known carriers get their own tracking page; "Other" uses the URL the shop typed in (https
 * only), and India Post (whose site has no link format) uses 17TRACK, which tracks it by number.
 */
export function trackingUrl(carrier: string, number: string, custom?: string | null): string | null {
  const n = encodeURIComponent(number.trim());
  if (!n) return null;
  switch (carrier) {
    case "DHL": return `https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id=${n}`;
    case "FedEx": return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
    case "Aramex": return `https://www.aramex.com/track/results?ShipmentNumber=${n}`;
    case "India Post": return `https://t.17track.net/en#nums=${n}`;
    default: return custom && /^https:\/\/[^\s"'<>]+$/.test(custom.trim()) ? custom.trim() : `https://t.17track.net/en#nums=${n}`;
  }
}

/** Stock and status after a stock change, keeping pre-orders as they are. */
export function stockStatus(b: { status: "in_stock" | "preorder" | "out_of_stock" }, stock: number) {
  if (b.status === "preorder") return b.status;
  return stock > 0 ? "in_stock" : "out_of_stock";
}
