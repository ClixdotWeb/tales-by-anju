import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { Address, Book, Category, InvoiceData, Order, OrderStatus, PaymentStatus } from "../types";
import type { Enquiry, EnquiryStatus, PreBookStatus, PreBooking, ReturnRequest, ReturnStatus, Review, ReviewStatus } from "../shop";

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** Each book is stored whole in `data`; id and slug are pulled out for lookups. */
export const books = pgTable("books", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  data: jsonb("data").$type<Book>().notNull(),
  position: integer("position").notNull().default(0),
  deleted: boolean("deleted").notNull().default(false),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const categories = pgTable("categories", {
  slug: text("slug").primaryKey(),
  data: jsonb("data").$type<Category>().notNull(),
  position: integer("position").notNull().default(0),
  createdAt: created(),
});

/** Small editable settings: coupons, shipping rates, site content. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<"customer" | "admin">().notNull().default("customer"),
  /** Set once the person has opened the link we emailed. Until then the account can't see orders placed with its email. */
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: created(),
  /** Two-factor sign-in (authenticator app). `totpSecret` is set once confirmed; `totpPending` while setting up. */
  totpSecret: text("totp_secret"),
  totpPending: text("totp_pending"),
  /** Last 30-second step a code was used for, so a code can't be used twice. */
  totpLastStep: integer("totp_last_step"),
});

/** One-time links sent by email (confirm address, reset password). `id` is the SHA-256 of the token in the link. */
export const emailTokens = pgTable(
  "email_tokens",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"verify" | "reset">().notNull(),
    email: text("email").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: created(),
  },
  (t) => [index("email_tokens_user_idx").on(t.userId)]
);

/** Newsletter sign-ups (footer, home page and the checkout tick-box). */
export const subscribers = pgTable("subscribers", {
  email: text("email").primaryKey(),
  source: text("source").notNull(),
  createdAt: created(),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
  /** Secret in every marketing email's unsubscribe link. */
  unsubscribeToken: text("unsubscribe_token").notNull().default(sql`gen_random_uuid()::text`),
});

/** Login sessions. `id` is the SHA-256 of the cookie token, so a leaked database can't be used to log in. */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: created(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)]
);

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    status: text("status").$type<OrderStatus>().notNull(),
    total: integer("total").notNull(),
    data: jsonb("data").$type<Order>().notNull(),
    createdAt: created(),
    /** The amount charged, in integer minor units of `currency` (pence, cents, paise). `total` is the old whole-unit column. */
    totalMinor: integer("total_minor").notNull().default(0),
    /** Only a verified gateway webhook may set "paid". Every order starts "pending". */
    paymentStatus: text("payment_status").$type<PaymentStatus>().notNull().default("pending"),
    paymentProvider: text("payment_provider"),
    /** The gateway's payment / intent id. */
    paymentRef: text("payment_ref"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    currency: text("currency").notNull().default("INR"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    /** Stripe Checkout Session that pays for this order. */
    stripeSessionId: text("stripe_session_id"),
    /** Unpaid orders are released (stock back, Cancelled) after this time if no payment arrives. */
    paymentExpiresAt: timestamp("payment_expires_at", { withTimezone: true }),
    /** Tax Stripe Tax added at checkout (minor units; 0 when prices include tax). Included in total_minor once paid. */
    taxMinor: integer("tax_minor").notNull().default(0),
    /** Total refunded so far, in minor units (from Stripe's charge.refunded). */
    amountRefundedMinor: integer("amount_refunded_minor").notNull().default(0),
    /** Set while a chargeback is open (Stripe dispute status, e.g. "needs_response"). */
    disputeStatus: text("dispute_status"),
    /** When the "how did you like your books?" email went out (once per order). */
    reviewRequestedAt: timestamp("review_requested_at", { withTimezone: true }),
    /** Set when the parcel is handed to the carrier ("Mark shipped"). */
    carrier: text("carrier"),
    trackingNumber: text("tracking_number"),
    trackingUrl: text("tracking_url"),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    /** Something the shop must look at (amount mismatch, paid after cancellation, dispute…). */
    paymentFlag: text("payment_flag"),
  },
  (t) => [index("orders_email_idx").on(t.email), index("orders_created_idx").on(t.createdAt), index("orders_payment_status_idx").on(t.paymentStatus), uniqueIndex("orders_stripe_session_idx").on(t.stripeSessionId)]
);

export const reviews = pgTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    bookId: text("book_id").notNull(),
    data: jsonb("data").$type<Review>().notNull(),
    createdAt: created(),
    /** Who wrote it. Reviews can only come from signed-in customers who received the book. */
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    /** Only "approved" reviews are public. New ones wait for the admin. */
    status: text("status").$type<ReviewStatus>().notNull().default("pending"),
    /** The writer had a delivered order containing this book when the review was written. */
    verified: boolean("verified").notNull().default(false),
  },
  (t) => [
    uniqueIndex("reviews_user_book_idx").on(t.userId, t.bookId).where(sql`${t.userId} is not null`),
    index("reviews_book_status_idx").on(t.bookId, t.status),
  ]
);

export const returns = pgTable("returns", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  email: text("email").notNull(),
  status: text("status").$type<ReturnStatus>().notNull(),
  data: jsonb("data").$type<ReturnRequest>().notNull(),
  createdAt: created(),
});

export const enquiries = pgTable("enquiries", {
  id: text("id").primaryKey(),
  status: text("status").$type<EnquiryStatus>().notNull(),
  data: jsonb("data").$type<Enquiry>().notNull(),
  createdAt: created(),
});

export const prebookings = pgTable(
  "prebookings",
  {
    id: text("id").primaryKey(),
    type: text("type").$type<PreBooking["type"]>().notNull(),
    email: text("email").notNull(),
    status: text("status").$type<PreBookStatus>().notNull(),
    data: jsonb("data").$type<PreBooking>().notNull(),
    createdAt: created(),
  },
  (t) => [index("prebookings_created_idx").on(t.createdAt)]
);

/** One row per order that used a coupon. Usage limits count rows whose order isn't cancelled. */
export const couponRedemptions = pgTable(
  "coupon_redemptions",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull(),
    orderId: text("order_id").notNull().unique().references(() => orders.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    /** Money discount given (0 for free shipping). */
    discount: integer("discount").notNull().default(0),
    /** Shipping waived by a free-shipping coupon. */
    shippingWaived: integer("shipping_waived").notNull().default(0),
    createdAt: created(),
  },
  (t) => [index("coupon_redemptions_code_email_idx").on(t.code, t.email)]
);

/** Every order status change: who made it, from what, to what, and when. */
export const orderEvents = pgTable(
  "order_events",
  {
    id: serial("id").primaryKey(),
    orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    /** null for the order being created. */
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    actorType: text("actor_type").$type<"customer" | "admin" | "system">().notNull(),
    actorUserId: integer("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    /** Kept even if the account is deleted later. */
    actorEmail: text("actor_email"),
    note: text("note"),
    createdAt: created(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId, t.createdAt)]
);

/** Stripe webhook events already handled (event id), so a retried or duplicated event is ignored. */
export const stripeEvents = pgTable(
  "stripe_events",
  {
    id: text("id").primaryKey(),
    type: text("type").notNull(),
    orderId: text("order_id"),
    processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("stripe_events_order_idx").on(t.orderId)]
);

/**
 * Invoices and credit notes. Numbers are sequential with no gaps per kind and year (taken from invoice_counters inside
 * the same transaction). `data` is a frozen copy of everything printed (seller details, lines, amounts), so later changes
 * to the shop never alter an issued document.
 */
export const invoices = pgTable(
  "invoices",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull().unique(),
    kind: text("kind").$type<"invoice" | "credit_note">().notNull(),
    orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "restrict" }),
    /** Credit notes: the invoice they correct. */
    invoiceNumber: text("invoice_number"),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull(),
    data: jsonb("data").$type<InvoiceData>().notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("invoices_order_idx").on(t.orderId)]
);

export const invoiceCounters = pgTable("invoice_counters", {
  key: text("key").primaryKey(),
  last: integer("last").notNull().default(0),
});

/** Saved delivery addresses of signed-in customers (guests type theirs at checkout). */
export const addresses = pgTable(
  "addresses",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    data: jsonb("data").$type<Omit<Address, "id">>().notNull(),
    createdAt: created(),
  },
  (t) => [index("addresses_user_idx").on(t.userId)]
);

/** The cart of a signed-in customer, so it follows them between devices. Guests keep theirs in the browser only. */
export const carts = pgTable("carts", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  items: jsonb("items").$type<{ id: string; qty: number }[]>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  /** When the one "you left something in your cart" email went out; cleared when the cart changes. */
  remindedAt: timestamp("reminded_at", { withTimezone: true }),
});

/**
 * Rate-limit counters (login, sign-up, forms…), shared by every app instance and kept across restarts. `key` is a
 * SHA-256 hash of what is being limited (IP, email…), so no personal data is stored here.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("rate_limits_reset_idx").on(t.resetAt)]
);
