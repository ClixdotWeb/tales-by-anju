export type Language = "Malayalam" | "English" | "Hindi";
export type Format = "Paperback" | "Hardcover" | "eBook";
export type StockStatus = "in_stock" | "preorder" | "out_of_stock";

export interface Book {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  author: string;
  authorSlug: string;
  category: string;
  language: Language;
  format: Format;
  price: number; // shop currency (SHOP_CURRENCY), major units
  compareAt: number | null; // regular price when on sale, same currency
  rating: number;
  reviewCount: number;
  stock: number;
  status: StockStatus;
  isNew: boolean;
  signed: boolean;
  tags: string[];
  description: string;
  descriptionMl: string | null;
  pages: number;
  publisher: string;
  publishedAt: string;
  releaseDate: string | null;
  isbn: string;
  sold: number;
  cover: string;
  coverRatio?: number; // height / width of the real cover image
  /** Shipping weight in grams (a typical weight for the format is used when missing). */
  weightGrams?: number | null;
  /** Parcel size in cm, for the shop's own reference and couriers. */
  dimensions?: { l: number; w: number; h: number } | null;
  backCover: string;
}

export interface Category {
  slug: string;
  name: string;
  nameMl: string;
  blurb: string;
  image?: string; // photo for tiles; built-in categories use /categories/<slug>.jpg
  custom?: boolean; // added from the admin
}

export interface CartItem {
  id: string;
  qty: number;
}

export interface Address {
  id: string;
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
}

/** "Placed" = waiting for payment; "Confirmed" = paid (set only by the Stripe webhook). */
export type OrderStatus = "Placed" | "Confirmed" | "Packed" | "Shipped" | "Out for delivery" | "Delivery failed" | "Returned to origin" | "Delivered" | "Cancelled";
export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded", "partially_refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface Order {
  id: string;
  createdAt: string;
  email: string;
  items: { id: string; title: string; qty: number; price: number }[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  /** Authoritative amounts in integer minor units of `currency` (orders from before this field only have the major-unit fields). */
  amounts?: { subtotal: number; discount: number; shipping: number; tax: number; total: number };
  currency: string;
  paymentMethod: string;
  shippingMethod: string;
  address: Omit<Address, "id">;
  status: OrderStatus;
  /** Read from the orders table columns (the source of truth), not from the stored JSON. */
  paymentStatus?: PaymentStatus;
  paymentProvider?: string | null;
  paymentRef?: string | null;
  paidAt?: string | null;
  deliveredAt?: string | null;
  totalMinor?: number;
  taxMinor?: number;
  amountRefundedMinor?: number;
  disputeStatus?: string | null;
  paymentFlag?: string | null;
  stripeSessionId?: string | null;
  notes?: string;
  /** Set by the checkout page so a double submit returns the first order instead of creating a second. */
  requestId?: string;
  /** Carrier and tracking, once shipped (also kept in the orders table columns). */
  tracking?: { carrier: string; number: string; url: string | null };
  shippedAt?: string | null;
  /** Why an unpaid order was cancelled automatically (e.g. "payment not completed"). */
  cancelReason?: string;
  /** Coupon code used, if any (also recorded in coupon_redemptions). */
  coupon?: string;
}

export interface User {
  name: string;
  email: string;
  role: "customer" | "admin";
  /** Has confirmed their email address (accounts only; orders stay hidden until then). */
  verified?: boolean;
  /** Admin only: two-factor sign-in is on. */
  twoFactor?: boolean;
}

/** Everything printed on an invoice or credit note, frozen when it is issued. Amounts in minor units. */
export interface InvoiceData {
  seller: { name: string; address: string; taxId: string; email: string };
  buyer: { name: string; email: string; address: string[] };
  orderId: string;
  orderDate: string;
  lines: { description: string; hsn: string; qty: number; unitMinor: number; totalMinor: number }[];
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  taxNote: string;
  paymentRef: string | null;
  /** Credit notes only. */
  reason?: string;
}
