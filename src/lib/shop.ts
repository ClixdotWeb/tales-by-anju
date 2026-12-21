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

/* ---------- shipping: zones × weight ---------- */
export const SHIPPING_ZONES = ["india", "uk", "europe", "canada", "world"] as const;
export type ZoneId = (typeof SHIPPING_ZONES)[number];
export const ZONE_NAMES: Record<ZoneId, string> = { india: "India", uk: "United Kingdom", europe: "Europe", canada: "Canada", world: "Rest of the world" };
/** One shipping speed in a zone. `base` covers the first 500 g; each further 500 g (or part) adds `perExtra500g`. */
export type ShipRate = { base: number; perExtra500g: number; eta: string };
/** Amounts in the shop currency (major units). Standard can be free from `freeOver` (subtotal after discount); express is optional. */
export type ZoneRates = { std: ShipRate & { freeOver: number | null }; exp: ShipRate | null };
export type ShippingRates = Record<ZoneId, ZoneRates>;
export const DEFAULT_SHIPPING: ShippingRates = {
  india: { std: { base: 49, perExtra500g: 20, eta: "3–6 business days", freeOver: 999 }, exp: { base: 129, perExtra500g: 40, eta: "1–3 business days" } },
  uk: { std: { base: 899, perExtra500g: 300, eta: "7–12 business days", freeOver: null }, exp: { base: 1499, perExtra500g: 450, eta: "4–6 business days" } },
  europe: { std: { base: 999, perExtra500g: 350, eta: "8–14 business days", freeOver: null }, exp: { base: 1799, perExtra500g: 500, eta: "5–8 business days" } },
  canada: { std: { base: 1099, perExtra500g: 400, eta: "10–16 business days", freeOver: null }, exp: { base: 1999, perExtra500g: 550, eta: "5–8 business days" } },
  world: { std: { base: 1199, perExtra500g: 400, eta: "8–14 business days", freeOver: null }, exp: { base: 1999, perExtra500g: 550, eta: "5–8 business days" } },
};

/** Settings saved before zones existed ({freeThreshold, inStd, …}) are turned into zones with the same prices (no weight surcharge). */
export function normalizeShipping(v: unknown): ShippingRates {
  const o = (v ?? {}) as Record<string, unknown>;
  if (o.india && typeof o.india === "object") {
    const out = {} as ShippingRates;
    for (const z of SHIPPING_ZONES) out[z] = ((o as Partial<ShippingRates>)[z] ?? DEFAULT_SHIPPING[z]) as ZoneRates;
    return out;
  }
  if (typeof o.inStd !== "number") return DEFAULT_SHIPPING;
  const n = (k: string) => Number(o[k]) || 0;
  const flat = (std: number, exp: number, stdEta: string, expEta: string, freeOver: number | null = null): ZoneRates => ({ std: { base: std, perExtra500g: 0, eta: stdEta, freeOver }, exp: { base: exp, perExtra500g: 0, eta: expEta } });
  return {
    india: flat(n("inStd"), n("inExp"), "3–6 business days", "1–3 business days", n("freeThreshold") || null),
    uk: flat(n("ukStd"), n("ukExp"), "7–12 business days", "4–6 business days"),
    europe: flat(n("intlStd"), n("intlExp"), "8–14 business days", "5–8 business days"),
    canada: flat(n("intlStd"), n("intlExp"), "8–14 business days", "5–8 business days"),
    world: flat(n("intlStd"), n("intlExp"), "8–14 business days", "5–8 business days"),
  };
}

/** Countries the checkout offers, grouped into zones. Anything else ships at "Rest of the world" rates. */
export const EUROPE = ["Austria", "Belgium", "Croatia", "Cyprus", "Czechia", "Denmark", "Estonia", "Finland", "France", "Germany", "Greece", "Hungary", "Iceland", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Malta", "Netherlands", "Norway", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden", "Switzerland"] as const;
export const CHECKOUT_COUNTRIES = ["United Kingdom", "Canada", "India", ...EUROPE, "United States", "United Arab Emirates", "Australia", "Other"];
export function zoneOf(country: string): ZoneId {
  if (country === "India") return "india";
  if (country === "United Kingdom") return "uk";
  if (country === "Canada") return "canada";
  if ((EUROPE as readonly string[]).includes(country)) return "europe";
  return "world";
}

/** Shipping weight of a book: its own weight, or a typical one for its format (eBooks weigh nothing). */
export const bookWeight = (b: { format: string; weightGrams?: number | null }) => (b.format === "eBook" ? 0 : b.weightGrams && b.weightGrams > 0 ? b.weightGrams : b.format === "Hardcover" ? 700 : 400);
/** Price of one speed for a parcel weight. */
export const rateFor = (r: ShipRate, grams: number) => Math.round((r.base + r.perExtra500g * Math.max(0, Math.ceil((grams - 500) / 500))) * 100) / 100;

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

export type ReturnStatus = "Requested" | "Approved" | "Rejected" | "Received" | "Refunded";
export type ReturnRequest = {
  id: string; orderId: string; email: string; reason: string; status: ReturnStatus; createdAt: string;
  /** Up to 3 photo URLs the customer added. */
  photos?: string[];
  /** The shop's check of the returned books (written when marking it received). */
  qcNote?: string;
  receivedAt?: string;
  /** Refund sent through Stripe for this return, in minor units. */
  refundMinor?: number;
  decidedAt?: string;
};
/** Return steps: Requested → Approved/Rejected → Received (with a quality-check note) → Refunded (via Stripe). */
export const RETURN_TRANSITIONS: Record<ReturnStatus, readonly ReturnStatus[]> = {
  Requested: ["Approved", "Rejected"],
  Approved: ["Received"],
  Received: ["Refunded"],
  Rejected: [],
  Refunded: [],
};
export const MAX_RETURN_PHOTOS = 3;
/** Days after delivery a return can be requested: RETURN_WINDOW_DAYS, default 7. */
export const returnWindowDays = (env: Record<string, string | undefined> = typeof process === "undefined" ? {} : process.env) => {
  const n = Number(env.RETURN_WINDOW_DAYS);
  return Number.isInteger(n) && n > 0 && n <= 365 ? n : 7;
};
/**
 * Last moment a return can be requested. Counts from delivered_at; orders delivered before that date was recorded
 * fall back to the order date plus 30 days.
 */
export function returnDeadline(o: { deliveredAt?: string | null; createdAt: string }, days: number): Date {
  return o.deliveredAt ? new Date(new Date(o.deliveredAt).getTime() + days * 86_400_000) : new Date(new Date(o.createdAt).getTime() + 30 * 86_400_000);
}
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
export type Review = {
  id: string; bookId: string; name: string; rating: number; text: string; date: string; status?: ReviewStatus; verified?: boolean;
  /** Up to 3 photo URLs. */
  photos?: string[];
  /** The shop's public answer. */
  reply?: { text: string; at: string };
};
export const MAX_REVIEW_PHOTOS = 3;
/** Days after delivery the review request email goes out (REVIEW_REQUEST_DAYS, default 5). */
export const reviewRequestDays = (env: Record<string, string | undefined> = typeof process === "undefined" ? {} : process.env) => {
  const n = Number(env.REVIEW_REQUEST_DAYS);
  return Number.isInteger(n) && n > 0 && n <= 60 ? n : 5;
};
export type Customer = { name: string; email: string; createdAt: string };

export type ShippingMethod = { id: string; label: string; eta: string; price: number };
/** Shipping choices for a country, a subtotal (after discount, major units) and a parcel weight in grams. */
export function shippingMethods(country: string, subtotal: number, r: ShippingRates = DEFAULT_SHIPPING, grams = 400): ShippingMethod[] {
  const zone = zoneOf(country);
  const z = normalizeShipping(r)[zone];
  const name = ZONE_NAMES[zone];
  const out: ShippingMethod[] = [{ id: "std", label: `Standard (${name})`, eta: z.std.eta, price: z.std.freeOver !== null && subtotal >= z.std.freeOver ? 0 : rateFor(z.std, grams) }];
  if (z.exp) out.push({ id: "exp", label: `Express (${name})`, eta: z.exp.eta, price: rateFor(z.exp, grams) });
  return out;
}

/** Major → minor units (all shop currencies have 2 decimals). Same as toMinor in ./currency. */
const minor = (major: number) => Math.round(Number(major) * 100);

/** Plain-language shipping rates for the policy and product pages, built from the live settings. */
export function shippingRateLines(rates: ShippingRates, fmt: (n: number) => string): string[] {
  const r = normalizeShipping(rates);
  return SHIPPING_ZONES.map((zone) => {
    const z = r[zone];
    const extra = z.std.perExtra500g ? ` + ${fmt(z.std.perExtra500g)} per extra 500 g` : "";
    const free = z.std.freeOver !== null ? `, free over ${fmt(z.std.freeOver)}` : "";
    const exp = z.exp ? `; express from ${fmt(z.exp.base)} (${z.exp.eta})` : "";
    return `${ZONE_NAMES[zone]}: standard from ${fmt(z.std.base)}${extra}${free} (${z.std.eta})${exp}`;
  });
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
  lines: { price: number; qty: number; grams?: number }[];
  coupon?: (Pick<Coupon, "type" | "value" | "appliesToShipping"> & { active?: boolean; minOrder?: number }) | null;
  country: string;
  methodId: string;
  rates?: ShippingRates;
  allDigital?: boolean;
}): { amounts: OrderAmounts; method: ShippingMethod; shippingBeforeCoupon: number } {
  const subtotal = input.lines.reduce((s, l) => s + minor(l.price) * l.qty, 0);
  const discount = couponDiscountMinor(input.coupon, subtotal);
  const grams = input.lines.reduce((g, l) => g + (l.grams ?? 400) * l.qty, 0);
  const methods = shippingMethods(input.country, (subtotal - discount) / 100, input.rates, grams);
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

/**
 * Merges the cart saved on the server with the one in this browser (on login): every book from both, the larger
 * quantity when both have it (never adding them up, so logging in twice doesn't double the cart), at most 99 each.
 */
export function mergeCarts(server: { id: string; qty: number }[], local: { id: string; qty: number }[], maxLines = 50) {
  const out = new Map<string, number>();
  for (const it of [...server, ...local]) {
    const q = Math.min(99, Math.max(1, Math.round(Number(it.qty) || 0)));
    if (typeof it.id === "string" && it.id) out.set(it.id, Math.max(out.get(it.id) ?? 0, q));
  }
  return [...out].slice(0, maxLines).map(([id, qty]) => ({ id, qty }));
}

/** Abandoned cart: one reminder, 24 h after the last change (but not for carts older than a week). */
export function cartReminderDue(c: { updatedAt: Date; remindedAt: Date | null; lines: number; consent: boolean; orderedSince: boolean }, now = new Date()) {
  const age = now.getTime() - c.updatedAt.getTime();
  return c.consent && !c.remindedAt && c.lines > 0 && !c.orderedSince && age >= 24 * 3_600_000 && age <= 7 * 86_400_000;
}

/**
 * Operations figures for Reports. Returns % = return requests per delivered order; RTO % = parcels returned to origin
 * per parcel that left the shop (shipped or later).
 */
export function opsMetrics(orders: { status: string; amountRefundedMinor?: number; currency: string }[], returns: { status: string }[]) {
  const shippedStates = ["Shipped", "Out for delivery", "Delivery failed", "Returned to origin", "Delivered"];
  const delivered = orders.filter((o) => o.status === "Delivered").length;
  const shipped = orders.filter((o) => shippedStates.includes(o.status)).length;
  const rto = orders.filter((o) => o.status === "Returned to origin").length;
  const refunds: Record<string, number> = {};
  for (const o of orders) if (o.amountRefundedMinor) refunds[o.currency] = (refunds[o.currency] ?? 0) + o.amountRefundedMinor;
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
  return { delivered, shipped, rto, returns: returns.length, returnsPct: pct(returns.length, delivered), rtoPct: pct(rto, shipped), refundedMinor: refunds };
}

/** One CSV cell: quoted, and safe to open in a spreadsheet (no formulas). */
export function csvCell(v: unknown) {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** True when text has NUL or other control characters (tabs and line breaks are fine). */
export const hasControlChars = (s: string) => /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(s);

/** Stock and status after a stock change, keeping pre-orders as they are. */
export function stockStatus(b: { status: "in_stock" | "preorder" | "out_of_stock" }, stock: number) {
  if (b.status === "preorder") return b.status;
  return stock > 0 ? "in_stock" : "out_of_stock";
}
