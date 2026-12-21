"use server";

/**
 * Every change to shop data goes through these server actions.
 * Admin actions check the session on the server, so the browser can't skip the login.
 */
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { verifyCaptcha } from "./server/captcha";
import { newTotpSecret, totpUri, verifyTotp } from "./server/totp";
import { clientIp } from "./server/ip";
import { revalidateTag } from "next/cache";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "./server/db";
import * as t from "./server/schema";
import { UserError, admin2faRequired, createSession, destroySession, emailLink, findEmailToken, getCurrentUser, issueEmailToken, rateLimit, rateLimitAll, requireAdmin, requireUser, requireVerifiedUser, isHttps } from "./server/auth";
import { AWAITING_PAYMENT, checkoutEnabled, randomId } from "./payment";
import { formatMoney, fromMinor, roundMoney, shopCurrency } from "./currency";
import { hashPassword, verifyPassword } from "./server/password";
import { MAX_PASSWORD, MIN_PASSWORD, minPasswordFor } from "./passwordRules";
import { STORE_TAG, couponUses, getSetting, loadAdminState, loadCoupons, loadCustomerState, orderCols, toOrder, type AdminState } from "./server/data";
import { deleteImage, ownedUpload, storeImage } from "./server/uploads";
import { sendMailLater, shopInbox } from "./server/mail";
import { captureError } from "./server/monitoring";
import { openCheckoutUrl, startCheckout } from "./server/checkout";
import { cancelOrder, logOrderNote, releaseUnpaidOrder } from "./server/orders";
import { RefundError, requestRefund } from "./server/payments";
import { documentsForOrder, issueInvoice } from "./server/invoices";
import { stripe } from "./server/stripe";
import { site } from "./site";
import {
  enquiryCustomerEmail, enquiryShopEmail, orderEmail, orderShopEmail, prebookCustomerEmail, prebookShopEmail,
  prebookStatusEmail, customerCancelShopEmail, resetEmail, returnEmail, returnShopEmail, verifyEmail, welcomeEmail,
} from "./server/emailTemplates";
import { EMAIL_RE, isPhone, type PreBookPayload } from "./prebook";
import type { Address, Book, Category, Order, OrderStatus, User } from "./types";
import {
  DEFAULT_CONTENT, DEFAULT_SHIPPING, SHIP_SCOPES, canTransition, isPaidState, CUSTOMER_CANCELLABLE, CARRIERS, MAX_REVIEW_PHOTOS, hasControlChars, mergeCarts, MAX_RETURN_PHOTOS, RETURN_TRANSITIONS, returnDeadline, returnWindowDays, RESTOCKING_STATUSES, SHIPPING_ZONES, ZONE_NAMES, bookWeight, normalizeShipping, trackingUrl, type Carrier, couponProblem, normalizeCoupon, priceOrder, stockStatus, toPublicCoupon,
  type PublicCoupon, type ShipScope,
  PREBOOK_STATUSES, REVIEW_STATUSES, type ReviewStatus, type Coupon, type Enquiry, type EnquiryStatus, type PreBooking, type PreBookStatus, type ReturnRequest, type ReturnStatus, type Review, type ShippingRates, type SiteContent,
} from "./shop";

export type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

async function act<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error("[action]", e);
    captureError(e, { kind: "server-action" }); // only when SENTRY_DSN is set
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/* ---------- input helpers ---------- */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function str(v: unknown, field: string, { min = 0, max = 500 } = {}) {
  const s = typeof v === "string" ? v.trim() : "";
  // NUL and other control characters (Postgres can't store NUL in text/JSON) get a clear message instead of a crash.
  if (hasControlChars(s)) throw new UserError(`${field} contains characters that aren't allowed.`);
  if (s.length < min) throw new UserError(min <= 1 ? `${field} is required.` : `${field} must be at least ${min} characters.`);
  if (s.length > max) throw new UserError(`${field} is too long (max ${max} characters).`);
  return s;
}
const email = (v: unknown) => {
  const e = str(v, "Email", { min: 3, max: 200 }).toLowerCase();
  if (!EMAIL.test(e)) throw new UserError("Please enter a valid email.");
  return e;
};
const int = (v: unknown, field: string, min = 0, max = 10_000_000) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < min || n > max) throw new UserError(`${field} must be a number from ${min} to ${max}.`);
  return n;
};
const newId = (prefix: string) => randomId(prefix, crypto.randomBytes(8));
/** An amount in major units of the shop currency, rounded to whole pence/cents/paise. */
const money = (v: unknown, field: string, min = 0, max = 10_000_000) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new UserError(`${field} must be an amount from ${min} to ${max}.`);
  return roundMoney(n);
};
/** Compared against when the email is unknown, so "no such account" takes as long as "wrong password". */
const DUMMY_HASH = "$2b$11$eCvNIHc2F6hfaH.VjYPKuuOetZqD7EOHyUlB.8k3RfvuRCsk2QHKe";
const dbCode = (e: unknown) => (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
const refresh = () => revalidateTag(STORE_TAG);

/** Cloudflare Turnstile check (passes when Turnstile isn't configured). */
async function requireCaptcha(token: unknown, action: string) {
  const ip = clientIp((await headers()).get("x-forwarded-for"));
  if (!(await verifyCaptcha(token, ip, { expectedAction: action }))) throw new UserError("Please complete the check that you're not a robot, then try again.");
}

/* ================= Accounts ================= */
/** The login form shows the code field when it gets this message. */
const TOTP_NEEDED = "Enter the 6-digit code from your authenticator app.";

/** Starts setting up two-factor sign-in for the admin: a new secret to add to an authenticator app. */
export async function startTwoFactorSetup() {
  return act(async () => {
    const me = await requireAdmin({ forSetup: true });
    const secret = newTotpSecret();
    await db().update(t.users).set({ totpPending: secret }).where(eq(t.users.id, me.id));
    return { secret, uri: totpUri(secret, me.email) };
  });
}

/** Turns two-factor sign-in on once a code from the app matches the new secret. Other sessions are signed out. */
export async function confirmTwoFactorSetup(code: string) {
  return act(async () => {
    const me = await requireAdmin({ forSetup: true });
    await rateLimit("totp-setup", 10, 15 * 60_000);
    const [u] = await db().select({ pending: t.users.totpPending }).from(t.users).where(eq(t.users.id, me.id)).limit(1);
    if (!u?.pending) throw new UserError("Start the set-up again.");
    const step = verifyTotp(u.pending, String(code));
    if (step === null) throw new UserError("That code doesn't match. Check the time on your phone and try the current code.");
    await db().update(t.users).set({ totpSecret: u.pending, totpPending: null, totpLastStep: step }).where(eq(t.users.id, me.id));
    await db().delete(t.sessions).where(eq(t.sessions.userId, me.id));
    await createSession(me.id);
    return null;
  });
}

/** Turns two-factor sign-in off (needs a current code; not allowed while ADMIN_2FA_REQUIRED=true). */
export async function disableTwoFactor(code: string) {
  return act(async () => {
    const me = await requireAdmin({ forSetup: true });
    if (admin2faRequired()) throw new UserError("Two-factor sign-in is required on this shop (ADMIN_2FA_REQUIRED), so it can't be turned off.");
    await rateLimit("totp-setup", 10, 15 * 60_000);
    const [u] = await db().select({ secret: t.users.totpSecret, last: t.users.totpLastStep }).from(t.users).where(eq(t.users.id, me.id)).limit(1);
    if (!u?.secret) return null;
    if (verifyTotp(u.secret, String(code), { lastStep: u.last }) === null) throw new UserError("That code isn't right.");
    await db().update(t.users).set({ totpSecret: null, totpPending: null, totpLastStep: null }).where(eq(t.users.id, me.id));
    return null;
  });
}

/* ---------------- sign-up / login ---------------- */
const publicUser = (u: { name: string; email: string; role: "customer" | "admin"; emailVerifiedAt: Date | null }): User => ({ name: u.name, email: u.email, role: u.role, verified: !!u.emailVerifiedAt });

async function sendVerification(u: { id: number; name: string; email: string }, welcome = false) {
  const link = emailLink("/verify-email", await issueEmailToken(u.id, "verify", u.email));
  sendMailLater({ to: u.email, ...(welcome ? welcomeEmail(u, link) : verifyEmail(u, link)) });
}

export async function login(input: { email: string; password: string; captcha?: string; totp?: string }) {
  return act<User>(async () => {
    await requireCaptcha(input?.captcha, "login");
    const e = email(input.email);
    await rateLimit("login-ip", 30);
    await rateLimitAll(`login:${e}`, 10);
    const [u] = await db().select().from(t.users).where(eq(t.users.email, e)).limit(1);
    const good = await verifyPassword(String(input.password ?? ""), u?.passwordHash ?? DUMMY_HASH);
    if (!u || !good) throw new UserError("Email or password is incorrect.");
    // Two-factor sign-in: the password alone isn't enough; the code from the authenticator app is checked too.
    if (u.totpSecret) {
      if (!input.totp) throw new UserError(TOTP_NEEDED);
      const step = verifyTotp(u.totpSecret, String(input.totp), { lastStep: u.totpLastStep });
      if (step === null) throw new UserError("That code isn't right. Use the current 6-digit code from your authenticator app.");
      await db().update(t.users).set({ totpLastStep: step }).where(eq(t.users.id, u.id));
    }
    await createSession(u.id);
    return publicUser(u);
  });
}

export async function register(input: { name: string; email: string; password: string; captcha?: string }) {
  return act<User>(async () => {
    await requireCaptcha(input?.captcha, "register");
    const name = str(input.name, "Name", { min: 2, max: 80 });
    const e = email(input.email);
    const password = str(input.password, "Password", { min: MIN_PASSWORD, max: MAX_PASSWORD });
    await rateLimit("register", 10, 60 * 60_000);
    const exists = await db().select({ id: t.users.id }).from(t.users).where(eq(t.users.email, e)).limit(1);
    if (exists.length) throw new UserError("An account with this email already exists. Try logging in.");
    const [u] = await db().insert(t.users).values({ name, email: e, passwordHash: await hashPassword(password), role: "customer" }).returning();
    await createSession(u.id);
    await sendVerification(u, true);
    return publicUser(u);
  });
}

export async function logout() {
  return act(async () => {
    await destroySession();
    return null;
  });
}

/** Sends the "confirm your email" link again. */
export async function resendVerification() {
  return act(async () => {
    const me = await requireUser();
    if (me.verified) return null;
    await rateLimit("resend", 5, 60 * 60_000);
    await rateLimitAll(`resend:${me.id}`, 5, 60 * 60_000);
    await sendVerification(me);
    return null;
  });
}

/** Always answers the same, so it can't be used to find out who has an account. */
export async function requestPasswordReset(input: { email: string; captcha?: string }) {
  return act(async () => {
    await requireCaptcha(input?.captcha, "reset");
    const e = email(input.email);
    await rateLimit("reset", 5, 60 * 60_000);
    await rateLimitAll(`reset:${e}`, 3, 60 * 60_000);
    const [u] = await db().select().from(t.users).where(eq(t.users.email, e)).limit(1);
    if (u) sendMailLater({ to: u.email, ...resetEmail(u, emailLink("/reset-password", await issueEmailToken(u.id, "reset", u.email))) });
    return null;
  });
}

/** Sets a new password from an emailed link, signs every old session out, and signs the person in. */
export async function resetPassword(input: { token: string; password: string }) {
  return act<User>(async () => {
    await rateLimit("reset-use", 10, 60 * 60_000);
    const tok = await findEmailToken(String(input.token ?? ""), "reset");
    if (!tok) throw new UserError("This link has expired or was already used. Please ask for a new one.");
    const [owner] = await db().select({ role: t.users.role }).from(t.users).where(eq(t.users.id, tok.userId)).limit(1);
    const password = str(input.password, "Password", { min: minPasswordFor(owner?.role), max: MAX_PASSWORD });
    const [u] = await db().update(t.users)
      .set({ passwordHash: await hashPassword(password), emailVerifiedAt: sql`coalesce(${t.users.emailVerifiedAt}, now())` })
      .where(and(eq(t.users.id, tok.userId), eq(t.users.email, tok.email))).returning();
    if (!u) throw new UserError("This link has expired or was already used. Please ask for a new one.");
    await db().delete(t.emailTokens).where(eq(t.emailTokens.userId, u.id));
    await db().delete(t.sessions).where(eq(t.sessions.userId, u.id));
    await createSession(u.id);
    return publicUser(u);
  });
}

export async function updateAccount(input: { name?: string; email?: string; password?: string; currentPassword?: string }) {
  return act<User>(async () => {
    const me = await requireUser();
    const patch: Partial<typeof t.users.$inferInsert> = {};
    if (input.name !== undefined) patch.name = str(input.name, "Name", { min: 2, max: 80 });
    const newEmail = input.email !== undefined && input.email.trim().toLowerCase() !== me.email ? email(input.email) : null;
    // Changing the login email or the password needs the current password, so a stolen session isn't enough to take over.
    if (newEmail || input.password) {
      await rateLimit(`account:${me.id}`, 10);
      const [row] = await db().select({ h: t.users.passwordHash }).from(t.users).where(eq(t.users.id, me.id)).limit(1);
      if (!row || !(await verifyPassword(String(input.currentPassword ?? ""), row.h))) throw new UserError("Your current password is not correct.");
    }
    if (newEmail) {
      const taken = await db().select({ id: t.users.id }).from(t.users).where(and(eq(t.users.email, newEmail), ne(t.users.id, me.id))).limit(1);
      if (taken.length) throw new UserError("Another account already uses that email.");
      patch.email = newEmail;
      patch.emailVerifiedAt = null;
    }
    if (input.password) {
      patch.passwordHash = await hashPassword(str(input.password, "New password", { min: minPasswordFor(me.role), max: MAX_PASSWORD }));
      // Log out every other device when the password changes.
      await db().delete(t.sessions).where(eq(t.sessions.userId, me.id));
      await createSession(me.id);
    }
    const [u] = await db().update(t.users).set(patch).where(eq(t.users.id, me.id)).returning();
    if (newEmail) await sendVerification(u);
    return publicUser(u);
  });
}

/** Orders in these states are still being handled, so the account can't be deleted yet. */
const OPEN_ORDER_STATES: OrderStatus[] = ["Placed", "Confirmed", "Packed", "Shipped", "Out for delivery", "Delivery failed"];

/**
 * "Delete my account": needs the current password. Personal data is removed: the account, sessions, saved addresses,
 * cart, newsletter sign-up and email links are deleted; past orders, returns, coupon use and order history keep only an
 * anonymous stand-in instead of the email, name, phone and address; reviews show as "Former customer". Issued invoices
 * and credit notes are kept unchanged, as the law requires the shop to keep its tax records.
 */
export async function deleteMyAccount(input: { password: string }) {
  return act(async () => {
    const me = await requireUser();
    await rateLimit(`delete-account:${me.id}`, 5, 60 * 60_000);
    if (me.role === "admin") throw new UserError("The shop admin account can't be deleted here.");
    const [row] = await db().select({ h: t.users.passwordHash }).from(t.users).where(eq(t.users.id, me.id)).limit(1);
    if (!row || !(await verifyPassword(String(input?.password ?? ""), row.h))) throw new UserError("Your password is not correct.");
    // Orders are only linked to accounts that confirmed the email address.
    const email = me.verified ? me.email : null;
    if (email) {
      const open = await db().select({ id: t.orders.id }).from(t.orders).where(and(eq(t.orders.email, email), inArray(t.orders.status, OPEN_ORDER_STATES))).limit(1);
      if (open.length) throw new UserError("You have an order that's still being handled. Please wait until it's delivered or cancelled, or contact us.");
      const openReturn = await db().select({ id: t.returns.id }).from(t.returns).where(and(eq(t.returns.email, email), inArray(t.returns.status, ["Requested", "Approved", "Received"]))).limit(1);
      if (openReturn.length) throw new UserError("You have a return in progress. Please wait until it's finished, or contact us.");
    }
    const stand = `deleted-${crypto.createHash("sha256").update(`${me.id}:${me.email}`).digest("hex").slice(0, 16)}@anonymised.invalid`;
    await db().transaction(async (tx) => {
      if (email) {
        const orders = await tx.select({ id: t.orders.id, data: t.orders.data }).from(t.orders).where(eq(t.orders.email, email));
        for (const o of orders) {
          const a = o.data.address;
          await tx.update(t.orders).set({
            email: stand,
            data: { ...o.data, email: stand, notes: undefined, address: { name: "Deleted customer", phone: "", line1: "", line2: "", city: "", state: "", postcode: "", country: a?.country ?? "" } },
          }).where(eq(t.orders.id, o.id));
        }
        const returns = await tx.select({ id: t.returns.id, data: t.returns.data }).from(t.returns).where(eq(t.returns.email, email));
        for (const r of returns) await tx.update(t.returns).set({ email: stand, data: { ...r.data, email: stand, reason: "(removed)", photos: [] } }).where(eq(t.returns.id, r.id));
        await tx.update(t.couponRedemptions).set({ email: stand }).where(eq(t.couponRedemptions.email, email));
        await tx.update(t.orderEvents).set({ actorEmail: null }).where(eq(t.orderEvents.actorEmail, email));
        await tx.delete(t.subscribers).where(eq(t.subscribers.email, email));
        await tx.delete(t.prebookings).where(eq(t.prebookings.email, email));
      }
      const reviews = await tx.select({ id: t.reviews.id, data: t.reviews.data }).from(t.reviews).where(eq(t.reviews.userId, me.id));
      for (const r of reviews) await tx.update(t.reviews).set({ data: { ...r.data, name: "Former customer" } }).where(eq(t.reviews.id, r.id));
      // Sessions, email links, addresses and the cart go with the user row (ON DELETE CASCADE).
      await tx.delete(t.users).where(eq(t.users.id, me.id));
    });
    await destroySession();
    refresh();
    return null;
  });
}

/** Newsletter sign-up. Answers the same whether or not the address was already on the list. */
export async function subscribeNewsletter(input: { email: string; source?: string; website?: string }) {
  return act(async () => {
    if (input?.website) return null; // hidden field only bots fill in
    await rateLimit("newsletter", 10, 60 * 60_000);
    const e = email(input.email);
    const source = ["footer", "home", "checkout"].includes(String(input.source)) ? String(input.source) : "site";
    await db().insert(t.subscribers).values({ email: e, source }).onConflictDoUpdate({ target: t.subscribers.email, set: { unsubscribedAt: null } });
    return null;
  });
}

/* ================= Loading private data ================= */
export async function loadAdmin() {
  return act<AdminState>(async () => {
    await requireAdmin();
    return loadAdminState();
  });
}

export async function loadMine() {
  return act(async () => {
    const me = await requireUser();
    // Orders are matched by email address, so an account only sees them once it has proved the address is its own.
    // Saved addresses belong to the account (not the email), so they show even before the email is confirmed.
    if (!me.verified) return { orders: [], returns: [], addresses: await listAddresses(me.id) };
    return loadCustomerState(me.email, me.id);
  });
}

/** An order can be viewed by its customer, the admin, or the browser that just placed it. */
export async function getOrder(id: string) {
  return act<Order | null>(async () => {
    const [row] = await db().select({ ...orderCols, id: t.orders.id, email: t.orders.email }).from(t.orders).where(eq(t.orders.id, String(id))).limit(1);
    if (!row) return null;
    const me = await getCurrentUser();
    const justPlaced = (await cookies()).get("tba_last_order")?.value === row.id;
    if (!justPlaced && me?.role !== "admin" && !(me?.verified && me.email === row.email)) return null;
    return toOrder(row);
  });
}

/* ================= Address book & cart (signed-in customers) ================= */
function cleanAddress(a: Partial<Omit<Address, "id">> | null | undefined): Omit<Address, "id"> {
  const x = a ?? {};
  return {
    name: str(x.name, "Name", { min: 2, max: 100 }), phone: str(x.phone, "Phone", { min: 8, max: 20 }),
    line1: str(x.line1, "Address", { max: 200 }), line2: str(x.line2, "Address line 2", { max: 200 }),
    city: str(x.city, "City", { max: 100 }), state: str(x.state, "State", { max: 100 }),
    postcode: str(x.postcode, "Postcode", { max: 20 }), country: str(x.country, "Country", { min: 2, max: 60 }),
  };
}
const listAddresses = async (userId: number): Promise<Address[]> =>
  (await db().select().from(t.addresses).where(eq(t.addresses.userId, userId)).orderBy(asc(t.addresses.id))).map((r) => ({ ...r.data, id: String(r.id) }));

/** Adds or updates (with id) one of the customer's saved addresses. At most 10. */
export async function saveAddress(input: Omit<Address, "id"> & { id?: string }) {
  return act<Address[]>(async () => {
    const me = await requireUser();
    const data = cleanAddress(input);
    if (data.line1.length < 4) throw new UserError("Please enter the street address.");
    if (input.id) {
      const r = await db().update(t.addresses).set({ data }).where(and(eq(t.addresses.id, Number(input.id) || 0), eq(t.addresses.userId, me.id))).returning({ id: t.addresses.id });
      if (!r.length) throw new UserError("That address no longer exists.");
    } else {
      const have = await listAddresses(me.id);
      if (have.some((x) => x.line1 === data.line1 && x.postcode === data.postcode)) return have;
      if (have.length >= 10) throw new UserError("You can save up to 10 addresses. Delete one first.");
      await db().insert(t.addresses).values({ userId: me.id, data });
    }
    return listAddresses(me.id);
  });
}

export async function deleteAddress(id: string) {
  return act<Address[]>(async () => {
    const me = await requireUser();
    await db().delete(t.addresses).where(and(eq(t.addresses.id, Number(id) || 0), eq(t.addresses.userId, me.id)));
    return listAddresses(me.id);
  });
}

/** Cart lines that still point at books in the shop. */
async function liveCart(items: { id: string; qty: number }[]) {
  const ids = items.map((i) => i.id);
  if (!ids.length) return [];
  const live = new Set((await db().select({ id: t.books.id }).from(t.books).where(and(inArray(t.books.id, ids), eq(t.books.deleted, false)))).map((r) => r.id));
  return items.filter((i) => live.has(i.id));
}

/** On login (and page load while signed in): merges this browser's cart with the saved one and returns the result. */
export async function syncCart(local: { id: string; qty: number }[]) {
  return act<{ id: string; qty: number }[]>(async () => {
    const me = await requireUser();
    const [row] = await db().select({ items: t.carts.items }).from(t.carts).where(eq(t.carts.userId, me.id)).limit(1);
    const merged = await liveCart(mergeCarts(row?.items ?? [], Array.isArray(local) ? local : []));
    await db().insert(t.carts).values({ userId: me.id, items: merged, updatedAt: new Date() }).onConflictDoUpdate({ target: t.carts.userId, set: { items: merged, updatedAt: new Date(), remindedAt: null } });
    return merged;
  });
}

/** Saves the signed-in customer's cart as it is now (called after each change). */
export async function saveCart(items: { id: string; qty: number }[]) {
  return act(async () => {
    const me = await getCurrentUser();
    if (!me) return null;
    await rateLimit("cart", 300, 15 * 60_000);
    const clean = mergeCarts([], Array.isArray(items) ? items : []);
    await db().insert(t.carts).values({ userId: me.id, items: clean, updatedAt: new Date() }).onConflictDoUpdate({ target: t.carts.userId, set: { items: clean, updatedAt: new Date(), remindedAt: null } });
    return null;
  });
}

/* ================= Checkout ================= */
/**
 * Checks one code for the cart page. The list of codes never leaves the server, and this is rate-limited so codes
 * can't be guessed. Usage limits per customer are checked again with the real email when the order is placed.
 */
export async function checkCoupon(input: { code: string; subtotal: number; email?: string }) {
  return act<PublicCoupon>(async () => {
    await rateLimit("coupon", 20, 15 * 60_000);
    const code = str(input.code, "Code", { min: 1, max: 30 }).toUpperCase();
    const subtotal = int(input.subtotal, "Subtotal", 0, 100_000_000);
    const who = input.email ? email(input.email) : (await getCurrentUser())?.email ?? null;
    const c = (await loadCoupons()).find((x) => x.code === code);
    const problem = couponProblem(c, { subtotal, format: formatMoney, ...(c ? await couponUses(c.code, who) : {}) });
    if (problem || !c) throw new UserError(problem ?? "That code isn't valid.");
    return toPublicCoupon(c);
  });
}

export type PlaceOrderInput = {
  email: string;
  items: { id: string; qty: number }[];
  coupon: string | null;
  country: string;
  shipMethod: string;
  address: Omit<Address, "id">;
  notes?: string;
  /** Made once per checkout page; sending the same order twice returns the first one instead of creating a second. */
  requestId?: string;
  /** The (unticked by default) "email me about new arrivals" box. */
  newsletter?: boolean;
};

export type PlacedOrder = Order & { checkoutUrl: string };

/**
 * Creates the order (prices, discount, shipping and stock all checked against the database), reserves its stock, and
 * starts a Stripe Checkout Session for exactly that total. The order stays "pending" until Stripe's webhook says it
 * was paid; nothing here, and nothing the browser sends, can mark it paid.
 */
export async function placeOrder(input: PlaceOrderInput) {
  return act<PlacedOrder>(async () => {
    // Checked here as well as on the page, so a hand-made request can't place orders while checkout is off.
    if (!checkoutEnabled()) throw new UserError("Online ordering isn't open yet. Please order on WhatsApp or by email.");
    const e = email(input.email);
    await rateLimit(`order:${e}`, 20, 60 * 60_000);
    const want = new Map<string, number>();
    for (const it of Array.isArray(input.items) ? input.items : []) want.set(String(it.id), (want.get(String(it.id)) ?? 0) + int(it.qty, "Quantity", 1, 99));
    if (!want.size) throw new UserError("Your cart is empty.");

    const requestId = typeof input.requestId === "string" && /^[A-Za-z0-9-]{16,64}$/.test(input.requestId) ? input.requestId : undefined;
    const findByRequest = async () => {
      if (!requestId) return null;
      const [r] = await db().select({ ...orderCols, email: t.orders.email }).from(t.orders).where(sql`${t.orders.data}->>'requestId' = ${requestId}`).limit(1);
      return r && r.email === e ? toOrder(r) : null;
    };
    const resume = async (o: Order): Promise<PlacedOrder> => {
      // The same checkout submitted again (double click, back button): send them to the same payment page.
      if (o.paymentStatus === "paid") return { ...o, checkoutUrl: `${site.url}/checkout/success?id=${encodeURIComponent(o.id)}` };
      const [row] = await db().select({ sid: t.orders.stripeSessionId }).from(t.orders).where(eq(t.orders.id, o.id)).limit(1);
      const url = o.status === "Placed" && o.paymentStatus === "pending" ? await openCheckoutUrl(row?.sid).catch(() => null) : null;
      if (!url) throw new UserError("That checkout has expired. Please reload the page and try again.");
      return { ...o, checkoutUrl: url };
    };
    const again = await findByRequest();
    if (again) return resume(again);
    const address = cleanAddress(input.address);
    const [coupons, rates] = await Promise.all([loadCoupons(), getSetting<unknown>("shipping", DEFAULT_SHIPPING).then(normalizeShipping)]);
    const couponCode = input.coupon ? String(input.coupon).trim().toUpperCase().slice(0, 30) : null;
    const me = await getCurrentUser();

    let order: Order;
    try {
    order = await db().transaction(async (tx) => {
      const rows = await tx.select().from(t.books).where(and(eq(t.books.deleted, false), inArray(t.books.id, [...want.keys()]))).for("update");
      const lines = [...want].map(([id, qty]) => {
        const row = rows.find((r) => r.id === id);
        if (!row) throw new UserError("A book in your cart is no longer available. Please review your cart.");
        const b = row.data;
        const tracked = b.status !== "preorder" && b.format !== "eBook";
        if (b.status === "out_of_stock" || (tracked && b.stock < qty))
          throw new UserError(b.stock > 0 && tracked ? `Only ${b.stock} left of “${b.titleEn ?? b.title}”.` : `“${b.titleEn ?? b.title}” is sold out.`);
        return { book: b, qty, tracked };
      });
      if (lines.some((l) => l.book.format !== "eBook") && address.line1.length < 4) throw new UserError("Please enter your street address.");

      const subtotal = lines.reduce((s, l) => s + l.book.price * l.qty, 0); // major units, for the coupon minimum
      // A code the customer typed must still be valid now, or the order stops with the reason (never a silent price change).
      const coupon = couponCode ? coupons.find((c) => c.code === couponCode) : undefined;
      if (couponCode) {
        // One order at a time per code, so two customers can't both take the last use.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"coupon:" + couponCode}))`);
        const problem = couponProblem(coupon, { subtotal, format: formatMoney, ...(coupon ? await couponUses(coupon.code, e, tx) : {}) });
        if (problem) throw new UserError(`${problem} Please remove the coupon and try again.`);
      }
      const allDigital = lines.every((l) => l.book.format === "eBook");
      // Every amount in integer minor units of the shop currency, from database prices only.
      const { amounts, method, shippingBeforeCoupon } = priceOrder({
        lines: lines.map((l) => ({ price: l.book.price, qty: l.qty, grams: bookWeight(l.book) })), coupon, country: address.country, methodId: String(input.shipMethod), rates, allDigital,
      });
      const currency = shopCurrency();

      const o: Order = {
        id: newId("TBA-"),
        createdAt: new Date().toISOString(),
        email: e,
        items: lines.map((l) => ({ id: l.book.id, title: l.book.titleEn ?? l.book.title, qty: l.qty, price: l.book.price })),
        subtotal: fromMinor(amounts.subtotal), discount: fromMinor(amounts.discount), shipping: fromMinor(amounts.shipping),
        total: fromMinor(amounts.total),
        amounts,
        currency,
        // No gateway yet: the browser can't claim a payment, so every order waits for one.
        paymentMethod: AWAITING_PAYMENT,
        shippingMethod: allDigital ? "Digital delivery" : `${method.label} (${method.eta})`,
        address,
        status: "Placed",
        paymentStatus: "pending",
        notes: str(input.notes, "Note", { max: 1000 }) || undefined,
        requestId,
        coupon: coupon?.code,
      };
      await tx.insert(t.orders).values({ id: o.id, email: o.email, status: o.status, total: Math.round(o.total), totalMinor: amounts.total, data: o, paymentStatus: "pending", currency });
      await tx.insert(t.orderEvents).values({ orderId: o.id, fromStatus: null, toStatus: "Placed", actorType: "customer", actorUserId: me?.email === e ? me.id : null, actorEmail: e });
      if (coupon)
        await tx.insert(t.couponRedemptions).values({
          code: coupon.code, orderId: o.id, email: e, userId: me?.email === e ? me.id : null,
          discount: amounts.discount, shippingWaived: shippingBeforeCoupon - amounts.shipping,
        });
      for (const l of lines) {
        const stock = l.tracked ? l.book.stock - l.qty : l.book.stock;
        const data: Book = { ...l.book, stock, status: l.tracked ? stockStatus(l.book, stock) : l.book.status };
        await tx.update(t.books).set({ data, updatedAt: new Date() }).where(eq(t.books.id, l.book.id));
      }
      return o;
    });
    } catch (err) {
      // Two identical submits at the same moment: the second hits the unique request id and gets the first order back.
      const dup = dbCode(err) === "23505" ? await findByRequest() : null;
      if (!dup) throw err;
      return resume(dup);
    }

    (await cookies()).set("tba_last_order", order.id, { httpOnly: true, sameSite: "lax", secure: await isHttps(), path: "/", maxAge: 86_400 });
    if (input.newsletter === true)
      void db().insert(t.subscribers).values({ email: e, source: "checkout" }).onConflictDoNothing().catch((err) => console.error("[newsletter]", (err as Error).message));
    refresh();
    // Order emails go out when Stripe confirms the payment (webhook), not now.
    let checkoutUrl: string;
    try {
      checkoutUrl = await startCheckout(order, `checkout-${requestId ?? order.id}`);
    } catch (err) {
      console.error("[checkout] could not start Stripe Checkout:", (err as Error).message);
      captureError(err, { kind: "checkout-start" });
      await releaseUnpaidOrder(order.id, "Payment could not be started").catch(() => {});
      refresh();
      throw new UserError("We couldn't open the secure payment page. Nothing was charged. Please try again in a moment.");
    }
    return { ...order, checkoutUrl };
  });
}

/**
 * The customer came back from Stripe without paying ("back to cart"). Ends that payment session and puts the stock back
 * straight away instead of waiting for it to expire. Only the browser that placed the order may do this.
 */
export async function abandonCheckout(orderId: string) {
  return act(async () => {
    const id = String(orderId);
    if ((await cookies()).get("tba_last_order")?.value !== id) return null;
    const [o] = await db().select({ sid: t.orders.stripeSessionId, status: t.orders.status, pay: t.orders.paymentStatus }).from(t.orders).where(eq(t.orders.id, id)).limit(1);
    if (!o || o.status !== "Placed" || o.pay !== "pending") return null;
    if (o.sid) {
      // If Stripe says it is already complete, leave the order alone: the webhook will mark it paid.
      const s = await stripe().checkout.sessions.retrieve(o.sid).catch(() => null);
      if (s?.status === "complete") return null;
      if (s?.status === "open") await stripe().checkout.sessions.expire(o.sid).catch(() => {});
    }
    if (await releaseUnpaidOrder(id, "Payment not completed (customer went back to the cart)", { actor: "customer" })) refresh();
    return null;
  });
}

/* ================= Customer submissions ================= */
/**
 * Reviews come only from signed-in customers (with a confirmed email) who have a Delivered order containing the
 * book, one per customer per book. They start "pending" and are public only after the admin approves them.
 */
export async function addReview(input: { bookId: string; name: string; rating: number; text: string; photos?: string[]; captcha?: string }) {
  return act<Review>(async () => {
    await requireCaptcha(input?.captcha, "review");
    const me = await getCurrentUser();
    if (!me) throw new UserError("Please log in to write a review. Reviews are from customers who bought the book.");
    if (!me.verified) throw new UserError("Please confirm your email address first. We sent you a link when you signed up.");
    await rateLimit("review", 10, 60 * 60_000);
    const bookId = str(input.bookId, "Book", { min: 1, max: 60 });
    const [b] = await db().select({ id: t.books.id }).from(t.books).where(eq(t.books.id, bookId)).limit(1);
    if (!b) throw new UserError("That book no longer exists.");
    const [bought] = await db().select({ id: t.orders.id }).from(t.orders)
      .where(and(eq(t.orders.email, me.email), eq(t.orders.status, "Delivered"), sql`${t.orders.data}->'items' @> ${JSON.stringify([{ id: bookId }])}::jsonb`))
      .limit(1);
    if (!bought) throw new UserError("Only customers who have received this book can review it.");
    const [already] = await db().select({ id: t.reviews.id }).from(t.reviews).where(and(eq(t.reviews.userId, me.id), eq(t.reviews.bookId, bookId))).limit(1);
    if (already) throw new UserError("You've already reviewed this book.");
    const rawPhotos = Array.isArray(input.photos) ? input.photos : [];
    if (rawPhotos.length > MAX_REVIEW_PHOTOS) throw new UserError(`You can add up to ${MAX_REVIEW_PHOTOS} photos.`);
    if (rawPhotos.some((p) => typeof p !== "string" || !p.startsWith("data:image/"))) throw new UserError("Please add photos as JPG, PNG or WebP images.");
    const photos = (await Promise.all(rawPhotos.map((p) => storeImage(p)))).filter((p): p is string => !!p);
    const r: Review = {
      id: crypto.randomUUID(), bookId,
      name: str(input.name, "Name", { max: 60 }) || me.name,
      rating: int(input.rating, "Rating", 1, 5),
      text: str(input.text, "Review", { min: 10, max: 2000 }),
      date: new Date().toISOString(),
      status: "pending",
      verified: true,
      ...(photos.length ? { photos } : {}),
    };
    try {
      await db().insert(t.reviews).values({ id: r.id, bookId, data: r, userId: me.id, status: "pending", verified: true });
    } catch (err) {
      if (dbCode(err) === "23505") throw new UserError("You've already reviewed this book.");
      throw err;
    }
    return r;
  });
}

export async function addEnquiry(input: { name: string; email: string; topic: string; message: string; captcha?: string }) {
  return act(async () => {
    await requireCaptcha(input?.captcha, "contact");
    await rateLimit("enquiry", 5, 60 * 60_000);
    const en: Enquiry = {
      id: crypto.randomUUID(), name: str(input.name, "Name", { min: 2, max: 100 }), email: email(input.email),
      topic: str(input.topic, "Topic", { min: 1, max: 80 }), message: str(input.message, "Message", { min: 5, max: 5000 }),
      status: "New", createdAt: new Date().toISOString(),
    };
    await db().insert(t.enquiries).values({ id: en.id, status: en.status, data: en });
    sendMailLater(
      { to: shopInbox(), replyTo: en.email, ...enquiryShopEmail(en) },
      { to: en.email, ...enquiryCustomerEmail(en) }
    );
    return null;
  });
}

/**
 * A pre-book request: "featured" (a featured book card) or "general" (the Pre-book Your Favorites form).
 * Saved for the admin; the customer and the shop are both emailed.
 */
export async function addPreBooking(input: PreBookPayload) {
  return act<{ id: string; createdAt: string }>(async () => {
    if (input?.type !== "featured" && input?.type !== "general") throw new UserError("Invalid pre-book type.");
    const name = str(input.name, "Name", { min: 2, max: 100 });
    const mail = email(input.email);
    if (!EMAIL_RE.test(mail)) throw new UserError("Please enter a valid email.");
    const phone = str(input.phone, "Phone", { max: 30 });
    if (phone && !isPhone(phone)) throw new UserError("Please enter a valid phone number.");
    const raw = Array.isArray(input.books) ? input.books.slice(0, 10) : [];
    const books = raw
      .map((b) => ({ title: str(b?.title, "Book title", { max: 200 }), author: str(b?.author, "Author", { max: 120 }) || undefined, qty: int(b?.qty, "Quantity", 1, 99) }))
      .filter((b) => b.title);
    if (!books.length) throw new UserError("Please add at least one book.");
    const notes = str(input.notes, "Notes", { max: 2000 }) || undefined;
    await rateLimit("prebook", 10, 60 * 60_000);

    const p: PreBooking = {
      id: newId("PB-"), type: input.type, name, email: mail, phone: phone || undefined, books,
      quantity: books.reduce((n, b) => n + b.qty, 0), notes, status: "New", createdAt: new Date().toISOString(),
    };
    await db().insert(t.prebookings).values({ id: p.id, type: p.type, email: p.email, status: p.status, data: p });

    sendMailLater(
      { to: shopInbox(), replyTo: mail, ...prebookShopEmail(p) },
      { to: mail, ...prebookCustomerEmail(p) }
    );
    return { id: p.id, createdAt: p.createdAt };
  });
}

/**
 * A return request from My Orders: own delivered order, within the return window (RETURN_WINDOW_DAYS from delivery,
 * default 7), one per order, with a reason and up to 3 photos (JPG/PNG/WebP, 5 MB each).
 */
export async function requestReturn(input: { orderId: string; reason: string; photos?: string[] }) {
  return act<ReturnRequest>(async () => {
    const me = await requireVerifiedUser();
    await rateLimit("return", 10, 60 * 60_000);
    const [o] = await db().select().from(t.orders).where(eq(t.orders.id, String(input.orderId))).limit(1);
    if (!o || o.email !== me.email) throw new UserError("We couldn't find that order on your account.");
    if (o.status !== "Delivered") throw new UserError("Returns can be requested once the order is delivered.");
    const days = returnWindowDays();
    if (Date.now() > returnDeadline({ deliveredAt: o.deliveredAt?.toISOString() ?? null, createdAt: o.createdAt.toISOString() }, days).getTime())
      throw new UserError(`The ${days}-day return window for this order has closed. If something is wrong with your books, please contact us.`);
    const dup = await db().select({ id: t.returns.id }).from(t.returns).where(eq(t.returns.orderId, o.id)).limit(1);
    if (dup.length) throw new UserError("A return has already been requested for this order.");
    const reason = str(input.reason, "Reason", { min: 5, max: 1000 });
    const raw = Array.isArray(input.photos) ? input.photos : [];
    if (raw.length > MAX_RETURN_PHOTOS) throw new UserError(`You can add up to ${MAX_RETURN_PHOTOS} photos.`);
    if (raw.some((p) => typeof p !== "string" || !p.startsWith("data:image/"))) throw new UserError("Please add photos as JPG, PNG or WebP images.");
    // storeImage checks the type (JPG/PNG/WebP) and size (5 MB) and stores them like admin uploads.
    const photos = (await Promise.all(raw.map((p) => storeImage(p)))).filter((p): p is string => !!p);
    const r: ReturnRequest = { id: newId("RET-"), orderId: o.id, email: o.email, reason, photos, status: "Requested", createdAt: new Date().toISOString() };
    await db().insert(t.returns).values({ id: r.id, orderId: r.orderId, email: r.email, status: r.status, data: r });
    sendMailLater(
      { to: r.email, ...returnEmail("Requested", r, o.data.address?.name) },
      { to: shopInbox(), replyTo: r.email, ...returnShopEmail(r) }
    );
    return r;
  });
}

/* ================= Admin: images ================= */
/**
 * After an image is replaced or its book/category is deleted, removes it from Cloudinary (or local
 * storage), unless another live book or category still uses the same file. Runs in the background
 * and never fails the admin action that triggered it.
 */
function removeUnusedImages(...urls: (string | undefined | null)[]) {
  const owned = [...new Set(urls.filter((u): u is string => !!u && !!ownedUpload(u)))];
  if (!owned.length) return;
  void (async () => {
    for (const url of owned) {
      try {
        const needle = `%${url}%`;
        const [b] = await db().select({ id: t.books.id }).from(t.books).where(and(eq(t.books.deleted, false), sql`${t.books.data}::text like ${needle}`)).limit(1);
        const [c] = await db().select({ s: t.categories.slug }).from(t.categories).where(sql`${t.categories.data}::text like ${needle}`).limit(1);
        if (b || c) continue;
        await deleteImage(url);
      } catch (e) {
        console.error(`[images] could not check ${url}:`, (e as Error).message);
      }
    }
  })();
}

/* ================= Admin: books ================= */
const BOOK_TEXT = ["title", "titleEn", "author", "authorSlug", "category", "description", "descriptionMl", "publisher", "publishedAt", "releaseDate", "isbn"] as const;
// rating, reviewCount and sold are not editable: they are computed from real reviews and paid orders.
const BOOK_NUM = ["price", "compareAt", "stock", "pages", "coverRatio"] as const;

/** Image addresses must be a site path or an https link, never something like javascript:. */
function imageUrl(v: string | undefined) {
  if (v === undefined || v === "") return undefined;
  if (!/^(\/[\w./-]+|https:\/\/[^\s"'<>]+)$/.test(v) || v.includes("..")) throw new UserError("That image address isn't valid.");
  return v;
}

async function cleanBookPatch(p: Partial<Book>): Promise<Partial<Book>> {
  const out: Partial<Book> = {};
  for (const k of BOOK_TEXT) if (k in p) {
    const v = p[k] == null ? null : String(p[k]).slice(0, k.startsWith("description") ? 10_000 : 300);
    if (v && hasControlChars(v)) throw new UserError(`${k} contains characters that aren't allowed.`);
    (out as Record<string, unknown>)[k] = v;
  }
  const LIMITS: Record<(typeof BOOK_NUM)[number], [number, number]> = { price: [0.5, 1_000_000], compareAt: [0, 1_000_000], stock: [0, 1_000_000], pages: [0, 100_000], coverRatio: [0.2, 5] };
  for (const k of BOOK_NUM) if (k in p) {
    if (p[k] == null) { (out as Record<string, unknown>)[k] = null; continue; }
    const n = Number(p[k]);
    const [lo, hi] = LIMITS[k];
    if (!Number.isFinite(n)) throw new UserError(`${k} must be a number.`);
    if (k === "price" && n < 0.5) throw new UserError("Price must be at least 0.50.");
    const v = Math.min(hi, Math.max(lo, n));
    // Prices may have pence/cents (2 decimals); counts are whole numbers.
    (out as Record<string, unknown>)[k] = k === "coverRatio" ? v : k === "price" || k === "compareAt" ? roundMoney(v) : Math.round(v);
  }
  if (p.language && ["Malayalam", "English", "Hindi"].includes(p.language)) out.language = p.language;
  if (p.format && ["Paperback", "Hardcover", "eBook"].includes(p.format)) out.format = p.format;
  if (p.status && ["in_stock", "preorder", "out_of_stock"].includes(p.status)) out.status = p.status;
  if ("weightGrams" in p) out.weightGrams = p.weightGrams === null || (p.weightGrams as unknown) === "" ? null : int(p.weightGrams, "Weight (g)", 0, 20_000) || null;
  if ("dimensions" in p) {
    const d = p.dimensions;
    const cm = (v: unknown, f: string) => {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 200) throw new UserError(`${f} must be 0–200 cm.`);
      return Math.round(n * 10) / 10;
    };
    out.dimensions = !d || (!Number(d.l) && !Number(d.w) && !Number(d.h)) ? null : { l: cm(d.l, "Length"), w: cm(d.w, "Width"), h: cm(d.h, "Height") };
  }
  if (typeof p.isNew === "boolean") out.isNew = p.isNew;
  if (typeof p.signed === "boolean") out.signed = p.signed;
  if (Array.isArray(p.tags)) out.tags = p.tags.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 40)).filter(Boolean).slice(0, 20);
  if ("cover" in p) out.cover = imageUrl((await storeImage(p.cover)) ?? undefined);
  if ("backCover" in p) out.backCover = imageUrl((await storeImage(p.backCover)) ?? undefined);
  return out;
}

export async function patchBook(id: string, patch: Partial<Book> & { deleted?: boolean }) {
  return act<Book>(async () => {
    await requireAdmin();
    const clean = await cleanBookPatch(patch); // uploads happen before the row is locked
    // Locked like placeOrder, so an edit made while someone is buying can't overwrite the stock that order just took.
    const { row, data, deleted } = await db().transaction(async (tx) => {
      const [row] = await tx.select().from(t.books).where(eq(t.books.id, id)).for("update").limit(1);
      if (!row) throw new UserError("That book no longer exists.");
      const data = { ...row.data, ...clean } as Book;
      if (clean.stock !== undefined && clean.status === undefined) data.status = stockStatus(row.data, data.stock);
      const deleted = patch.deleted === true ? true : row.deleted;
      await tx.update(t.books).set({ data, deleted, updatedAt: new Date() }).where(eq(t.books.id, id));
      return { row, data, deleted };
    });
    // Book deleted: drop both covers. Cover replaced or removed: drop the old one.
    removeUnusedImages(
      deleted || row.data.cover !== data.cover ? row.data.cover : null,
      deleted || row.data.backCover !== data.backCover ? row.data.backCover : null
    );
    refresh();
    return data;
  });
}

export async function addBook(book: Book) {
  return act<Book>(async () => {
    await requireAdmin();
    const clean = await cleanBookPatch(book);
    if (!clean.title || !clean.author || !clean.price) throw new UserError("Title, author and price are required.");
    let slug = String(book.slug || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80) || `book-${Date.now()}`;
    const taken = await db().select({ id: t.books.id }).from(t.books).where(eq(t.books.slug, slug)).limit(1);
    if (taken.length) slug += `-${Date.now().toString(36)}`;
    const data = { ...book, ...clean, rating: 0, reviewCount: 0, sold: 0, id: `n${Date.now().toString(36)}${crypto.randomInt(10, 99)}`, slug } as Book;
    await db().insert(t.books).values({ id: data.id, slug, data, position: 100_000 });
    refresh();
    return data;
  });
}

/* ================= Admin: categories ================= */
async function cleanCategory(c: Partial<Category>): Promise<Partial<Category>> {
  const out: Partial<Category> = {};
  if ("name" in c) out.name = str(c.name, "Name", { min: 1, max: 60 });
  if ("nameMl" in c) out.nameMl = str(c.nameMl, "Malayalam name", { max: 60 });
  if ("blurb" in c) out.blurb = str(c.blurb, "Description", { max: 300 });
  if ("image" in c) out.image = (await storeImage(c.image)) ?? undefined;
  return out;
}

export async function addCategory(c: Category) {
  return act<Category>(async () => {
    await requireAdmin();
    const slug = String(c.slug || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
    if (!slug) throw new UserError("Name is required.");
    const exists = await db().select({ s: t.categories.slug }).from(t.categories).where(eq(t.categories.slug, slug)).limit(1);
    if (exists.length) throw new UserError("A category with this name already exists.");
    const data = { slug, nameMl: "", blurb: "", ...(await cleanCategory(c)), custom: true } as Category;
    await db().insert(t.categories).values({ slug, data, position: 1000 });
    refresh();
    return data;
  });
}

export async function updateCategory(slug: string, patch: Partial<Category>) {
  return act<Category>(async () => {
    await requireAdmin();
    const [row] = await db().select().from(t.categories).where(eq(t.categories.slug, slug)).limit(1);
    if (!row) throw new UserError("That category no longer exists.");
    const data = { ...row.data, ...(await cleanCategory(patch)) };
    await db().update(t.categories).set({ data }).where(eq(t.categories.slug, slug));
    if (row.data.image !== data.image) removeUnusedImages(row.data.image);
    refresh();
    return data;
  });
}

export async function deleteCategory(slug: string) {
  return act(async () => {
    await requireAdmin();
    const used = await db().select({ data: t.books.data }).from(t.books).where(eq(t.books.deleted, false));
    if (used.some((b) => b.data.category === slug)) throw new UserError("Move this category's books to another category first.");
    const [row] = await db().delete(t.categories).where(eq(t.categories.slug, slug)).returning();
    if (row) removeUnusedImages(row.data.image);
    refresh();
    return null;
  });
}

/* ================= Admin: settings ================= */
async function putSetting(key: "coupons" | "shipping" | "content", value: unknown) {
  await db().insert(t.settings).values({ key, value }).onConflictDoUpdate({ target: t.settings.key, set: { value } });
  refresh();
}

/** A date from the admin form (YYYY-MM-DD or ISO) as ISO, or null when empty. */
function couponDate(v: unknown, field: string, endOfDay = false) {
  if (v === null || v === undefined || v === "") return null;
  const s = String(v);
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+05:30` : s);
  if (Number.isNaN(d.getTime())) throw new UserError(`${field} isn't a valid date.`);
  return d.toISOString();
}
const optionalLimit = (v: unknown, field: string) => (v === null || v === undefined || v === "" || Number(v) === 0 ? null : int(v, field, 1, 1_000_000));

export async function saveCoupon(c: Coupon, originalCode?: string) {
  return act<Coupon[]>(async () => {
    await requireAdmin();
    const code = String(c.code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new UserError("Use 3–20 letters or numbers, no spaces.");
    if (!["pct", "flat", "ship"].includes(c.type)) throw new UserError("Pick a coupon type.");
    const value = c.type === "ship" ? 0 : c.type === "pct" ? int(c.value, "Percentage", 1, 90) : money(c.value, "Amount", 0.01, 100_000);
    const startsAt = couponDate(c.startsAt, "Start date");
    const expiresAt = couponDate(c.expiresAt, "End date", true);
    if (startsAt && expiresAt && expiresAt <= startsAt) throw new UserError("The end date must be after the start date.");
    if (c.appliesToShipping !== undefined && !SHIP_SCOPES.includes(c.appliesToShipping as ShipScope)) throw new UserError("Pick which shipping the coupon covers.");
    const clean: Coupon = normalizeCoupon({
      code, label: str(c.label, "Label", { max: 120 }), type: c.type, value, active: !!c.active,
      minOrder: c.minOrder ? money(c.minOrder, "Minimum order", 0, 10_000_000) : 0,
      startsAt, expiresAt,
      maxUsesTotal: optionalLimit(c.maxUsesTotal, "Total uses"),
      maxUsesPerUser: optionalLimit(c.maxUsesPerUser, "Uses per customer"),
      appliesToShipping: c.appliesToShipping,
    });
    const next = await updateCoupons((list) => {
      if (code !== originalCode && list.some((x) => x.code === code)) throw new UserError("That code already exists.");
      return [...list.filter((x) => x.code !== (originalCode ?? code)), clean].sort((a, b) => a.code.localeCompare(b.code));
    });
    return next;
  });
}

/**
 * The coupon list is one settings row, so every change is read-modify-write. A lock makes two admin saves at the
 * same moment take turns instead of the second silently dropping the first one's coupon.
 */
async function updateCoupons(change: (list: Coupon[]) => Coupon[]) {
  const next = await db().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('settings:coupons'))`);
    const [row] = await tx.select({ value: t.settings.value }).from(t.settings).where(eq(t.settings.key, "coupons")).limit(1);
    const next = change(((row?.value as Coupon[] | undefined) ?? []).map(normalizeCoupon));
    await tx.insert(t.settings).values({ key: "coupons", value: next }).onConflictDoUpdate({ target: t.settings.key, set: { value: next } });
    return next;
  });
  refresh();
  return next;
}

export async function deleteCoupon(code: string) {
  return act<Coupon[]>(async () => {
    await requireAdmin();
    return updateCoupons((list) => list.filter((c) => c.code !== code));
  });
}

export async function setShipping(r: ShippingRates) {
  return act<ShippingRates>(async () => {
    await requireAdmin();
    const clean = {} as ShippingRates;
    for (const z of SHIPPING_ZONES) {
      const zr = r?.[z];
      if (!zr?.std) throw new UserError(`Shipping rates for ${ZONE_NAMES[z]} are missing.`);
      const rate = (x: { base?: unknown; perExtra500g?: unknown; eta?: unknown } | null | undefined, what: string) => ({
        base: money(x?.base, `${ZONE_NAMES[z]} ${what} price`, 0, 100_000),
        perExtra500g: money(x?.perExtra500g ?? 0, `${ZONE_NAMES[z]} ${what} extra 500 g`, 0, 100_000),
        eta: str(x?.eta, `${ZONE_NAMES[z]} ${what} delivery time`, { min: 1, max: 60 }),
      });
      const freeOver = zr.std.freeOver === null || zr.std.freeOver === undefined || String(zr.std.freeOver) === "" ? null : money(zr.std.freeOver, `${ZONE_NAMES[z]} free-shipping threshold`, 0, 10_000_000);
      clean[z] = { std: { ...rate(zr.std, "standard"), freeOver }, exp: zr.exp ? rate(zr.exp, "express") : null };
    }
    await putSetting("shipping", clean);
    return clean;
  });
}

export async function setContent(c: SiteContent) {
  return act<SiteContent>(async () => {
    await requireAdmin();
    const clean: SiteContent = {
      announcements: (Array.isArray(c.announcements) ? c.announcements : []).map((m) => str(m, "Announcement", { max: 200 })).filter(Boolean).slice(0, 10),
      heroTitle: str(c.heroTitle, "Heading", { min: 1, max: 200 }),
      heroSubtitle: str(c.heroSubtitle, "Subtitle", { max: 400 }),
    };
    if (!clean.announcements.length) clean.announcements = DEFAULT_CONTENT.announcements;
    await putSetting("content", clean);
    return clean;
  });
}

/* ================= Admin: orders, returns, enquiries, reviews ================= */
const ORDER_STATUSES: OrderStatus[] = ["Placed", "Confirmed", "Packed", "Shipped", "Out for delivery", "Delivery failed", "Returned to origin", "Delivered", "Cancelled"];
function orderStatusEmail(o: Order, status: OrderStatus) {
  if (status === "Placed" || status === "Packed") return null;
  return { to: o.email, ...orderEmail(status, { ...o, status }) };
}

/**
 * Moves an order along ORDER_TRANSITIONS only, and logs who did it in order_events. Cancelling puts tracked stock back;
 * reinstating a cancelled order takes it off again and fails (instead of overselling) when the stock is no longer there.
 */
export async function setOrderStatus(id: string, status: OrderStatus) {
  return act<Order>(async () => {
    const me = await requireAdmin();
    if (!ORDER_STATUSES.includes(status)) throw new UserError("Unknown status.");
    if (status === "Cancelled") {
      const [cur] = await db().select({ status: t.orders.status, sid: t.orders.stripeSessionId, pay: t.orders.paymentStatus }).from(t.orders).where(eq(t.orders.id, String(id))).limit(1);
      // Cancelling an unpaid order: close its Stripe payment page first, so the customer can't pay for a cancelled order.
      if (cur?.status === "Placed" && cur.sid) {
        const s = await stripe().checkout.sessions.retrieve(cur.sid).catch(() => null);
        if (s?.status === "complete") throw new UserError("This order has just been paid. Refresh the page; it will show as Confirmed.");
        if (s?.status === "open") await stripe().checkout.sessions.expire(cur.sid).catch(() => {});
      }
      // Cancelling a paid order refunds what is left of it first (the admin confirms this in the dashboard).
      if (cur && cur.status !== "Cancelled" && canTransition(cur.status, "Cancelled") && isPaidState(cur.pay)) await refundOrThrow(String(id), undefined, { type: "admin", userId: me.id, email: me.email }, "order cancelled by the shop");
    }
    const { prev, next } = await db().transaction(async (tx) => {
      const [o] = await tx.select().from(t.orders).where(eq(t.orders.id, String(id))).for("update").limit(1);
      if (!o) throw new UserError("That order no longer exists.");
      if (o.status === status) return { prev: o, next: o };
      if (o.status === "Placed" && status !== "Cancelled")
        throw new UserError("This order hasn't been paid yet. It is confirmed automatically when Stripe reports the payment.");
      if (!canTransition(o.status, status)) throw new UserError(`An order can't go from ${o.status} to ${status}.`);
      if (status !== "Cancelled" && !isPaidState(o.paymentStatus))
        throw new UserError("This order isn't paid, so it can't be packed, shipped or reinstated.");
      if (o.status === "Cancelled" && (o.paymentStatus === "refunded" || o.paymentStatus === "partially_refunded"))
        throw new UserError("This order was refunded, so it can't be reinstated. Ask the customer to order again.");

      // Cancelled or returned to origin: books back on the shelf. Reinstating a cancelled order takes them off again.
      const delta = (RESTOCKING_STATUSES as readonly string[]).includes(status) ? 1 : o.status === "Cancelled" ? -1 : 0;
      if (delta) {
        for (const it of o.data.items) {
          const [b] = await tx.select().from(t.books).where(eq(t.books.id, it.id)).for("update").limit(1);
          if (delta < 0 && (!b || b.deleted)) throw new UserError(`“${it.title}” is no longer in the shop, so this order can't be reinstated.`);
          if (!b || b.data.status === "preorder" || b.data.format === "eBook") continue;
          if (delta < 0 && b.data.stock < it.qty)
            throw new UserError(`Not enough stock to reinstate this order: only ${b.data.stock} of “${it.title}” left (needs ${it.qty}).`);
          const stock = b.data.stock + delta * it.qty;
          await tx.update(t.books).set({ data: { ...b.data, stock, status: stockStatus(b.data, stock) }, updatedAt: new Date() }).where(eq(t.books.id, it.id));
        }
      }
      // delivered_at starts the return window, so it is stamped the moment the order becomes Delivered.
      const deliveredAt = status === "Delivered" ? new Date() : o.deliveredAt;
      // Reinstating a paid-after-cancellation order clears its flag.
      const paymentFlag = o.status === "Cancelled" ? null : o.paymentFlag;
      const [next] = await tx.update(t.orders).set({ status, data: { ...o.data, status }, deliveredAt, paymentFlag }).where(eq(t.orders.id, o.id)).returning();
      await tx.insert(t.orderEvents).values({ orderId: o.id, fromStatus: o.status, toStatus: status, actorType: "admin", actorUserId: me.id, actorEmail: me.email });
      return { prev: o, next };
    });
    // Tell the customer when their order ships or arrives (only when the status actually changes).
    if (prev.status !== status) {
      const mail = orderStatusEmail(prev.data, status);
      if (mail) sendMailLater(mail);
      refresh();
    }
    return toOrder(next);
  });
}

async function refundOrThrow(orderId: string, amount: number | undefined, actor: Parameters<typeof requestRefund>[2], reason: string) {
  try {
    return await requestRefund(orderId, amount, actor, reason);
  } catch (e) {
    if (e instanceof RefundError) throw new UserError(e.message);
    console.error("[refund]", (e as Error).message);
    captureError(e, { kind: "refund" });
    throw new UserError("Stripe couldn't make the refund just now. Nothing was changed; please try again.");
  }
}

/**
 * Admin refund: the full remaining amount, or part of it (amount in MINOR units). The order shows as refunded once
 * Stripe confirms it (charge.refunded webhook), which also emails the customer.
 */
export async function refundOrder(id: string, amountMinor?: number) {
  return act(async () => {
    const me = await requireAdmin();
    const r = await refundOrThrow(String(id), amountMinor === undefined || amountMinor === null ? undefined : Number(amountMinor), { type: "admin", userId: me.id, email: me.email }, amountMinor ? "partial refund by the shop" : "full refund by the shop");
    return { amount: r.amount, currency: r.currency, full: r.full };
  });
}

/**
 * "Cancel order" in My Orders (signed-in customer with a confirmed email, own order, not packed yet). A paid order is
 * refunded in full through Stripe first; the stock goes back and the customer and shop are emailed.
 */
export async function cancelMyOrder(orderId: string) {
  return act<Order>(async () => {
    const me = await requireVerifiedUser();
    await rateLimit("cancel-order", 10, 60 * 60_000);
    const id = String(orderId);
    const [o] = await db().select({ ...orderCols, email: t.orders.email }).from(t.orders).where(eq(t.orders.id, id)).limit(1);
    if (!o || o.email !== me.email) throw new UserError("We couldn't find that order on your account.");
    if (!(CUSTOMER_CANCELLABLE as readonly string[]).includes(o.status))
      throw new UserError(o.status === "Cancelled" ? "This order is already cancelled." : "This order is already being packed or on its way, so it can't be cancelled. You can return it once it arrives.");
    const actor = { type: "customer" as const, userId: me.id, email: me.email };
    if (o.status === "Placed") {
      // Unpaid: close the payment page (unless Stripe has just taken the payment), then release the stock.
      if (o.stripeSessionId) {
        const s = await stripe().checkout.sessions.retrieve(o.stripeSessionId).catch(() => null);
        if (s?.status === "complete") throw new UserError("Your payment has just gone through. Please refresh and try again.");
        if (s?.status === "open") await stripe().checkout.sessions.expire(o.stripeSessionId).catch(() => {});
      }
      if (!(await releaseUnpaidOrder(id, "Cancelled by the customer", { actor: "customer", actorEmail: me.email }))) throw new UserError("This order can no longer be cancelled. Please refresh.");
    } else {
      const paid = isPaidState(o.paymentStatus);
      if (paid) await refundOrThrow(id, undefined, actor, "cancelled by the customer");
      if (!(await cancelOrder(id, ["Confirmed"], actor, paid ? "Cancelled by the customer (refunded)" : "Cancelled by the customer")))
        throw new UserError("This order is already being packed, so it can't be cancelled. Please contact us.");
    }
    const [next] = await db().select(orderCols).from(t.orders).where(eq(t.orders.id, id)).limit(1);
    const done = toOrder(next);
    sendMailLater({ to: done.email, ...orderEmail("Cancelled", done) }, { to: shopInbox(), ...customerCancelShopEmail(done, o.status !== "Placed" && isPaidState(o.paymentStatus)) });
    refresh();
    return done;
  });
}

/**
 * "Mark shipped": records the carrier and tracking number (with its tracking link) and moves a Packed order to Shipped.
 * The Shipped email carries the tracking link; My Orders shows it.
 */
export async function shipOrder(id: string, input: { carrier: string; trackingNumber?: string; trackingUrl?: string }) {
  return act<Order>(async () => {
    await requireAdmin();
    const carrier = (CARRIERS as readonly string[]).includes(input?.carrier) ? (input.carrier as Carrier) : null;
    if (!carrier) throw new UserError("Choose a carrier.");
    const number = str(input.trackingNumber, "Tracking number", { max: 60 });
    if (number && !/^[A-Za-z0-9][A-Za-z0-9 -]{2,59}$/.test(number)) throw new UserError("That tracking number doesn't look right (letters, numbers, spaces and dashes).");
    const custom = str(input.trackingUrl, "Tracking link", { max: 300 });
    if (custom && !/^https:\/\/[^\s"'<>]+$/.test(custom)) throw new UserError("The tracking link must start with https://");
    const url = number ? trackingUrl(carrier, number, custom) : custom || null;
    const [o] = await db().select({ status: t.orders.status, data: t.orders.data }).from(t.orders).where(eq(t.orders.id, String(id))).limit(1);
    if (!o) throw new UserError("That order no longer exists.");
    if (o.status !== "Packed") throw new UserError("Only packed orders can be marked as shipped.");
    const tracking = { carrier, number, url };
    await db().update(t.orders).set({ carrier, trackingNumber: number || null, trackingUrl: url, shippedAt: new Date(), data: { ...o.data, tracking } }).where(eq(t.orders.id, String(id)));
    const r = await setOrderStatus(String(id), "Shipped");
    if (!r.ok) throw new UserError(r.error);
    return r.data;
  });
}

/** Invoice and credit notes of an order (admin, or the customer with a confirmed email). Download at /api/invoices/<number>. */
export async function orderDocuments(orderId: string) {
  return act(async () => {
    const me = await requireUser();
    const [o] = await db().select({ email: t.orders.email, pay: t.orders.paymentStatus }).from(t.orders).where(eq(t.orders.id, String(orderId))).limit(1);
    if (!o || !(me.role === "admin" || (me.verified && me.email === o.email))) throw new UserError("We couldn't find that order on your account.");
    // A paid order always has an invoice: issue it now if the payment webhook couldn't.
    if (isPaidState(o.pay) || o.pay === "refunded") await issueInvoice(String(orderId));
    return (await documentsForOrder(String(orderId))).map((d) => ({ ...d, issuedAt: d.issuedAt.toISOString() }));
  });
}

/**
 * Bulk "Mark packed" / "Mark shipped" for selected orders (up to 100). Each order goes through the same checks as one at a
 * time (paid, allowed move); bulk shipping records no tracking number. Returns what happened to each order.
 */
export async function bulkSetOrderStatus(ids: string[], status: "Packed" | "Shipped") {
  return act(async () => {
    await requireAdmin();
    if (status !== "Packed" && status !== "Shipped") throw new UserError("Bulk changes can mark orders packed or shipped.");
    const list = [...new Set((Array.isArray(ids) ? ids : []).map(String))].slice(0, 100);
    const results: { id: string; ok: boolean; error?: string }[] = [];
    for (const id of list) {
      const r = await setOrderStatus(id, status);
      results.push(r.ok ? { id, ok: true } : { id, ok: false, error: r.error });
    }
    return results;
  });
}

/** An order's status history, oldest first (admin only). */
export async function orderHistory(id: string) {
  return act(async () => {
    await requireAdmin();
    const rows = await db().select().from(t.orderEvents).where(eq(t.orderEvents.orderId, String(id))).orderBy(asc(t.orderEvents.createdAt), asc(t.orderEvents.id));
    return rows.map((r) => ({ from: r.fromStatus, to: r.toStatus, by: r.actorType === "admin" ? r.actorEmail ?? "admin" : r.actorType, note: r.note, at: r.createdAt.toISOString() }));
  });
}

/**
 * Moves a return one step: Requested → Approved / Rejected, Approved → Received (with the quality-check note).
 * "Refunded" only happens through refundReturn. Each step emails the customer and is logged on the order.
 */
export async function setReturnStatus(id: string, status: ReturnStatus, note?: string) {
  return act<ReturnRequest>(async () => {
    const me = await requireAdmin();
    if (status === "Refunded") throw new UserError("Use the Refund button: it refunds through Stripe and then marks the return refunded.");
    const [r] = await db().select().from(t.returns).where(eq(t.returns.id, String(id))).limit(1);
    if (!r) throw new UserError("That return no longer exists.");
    if (r.status === status) return r.data;
    if (!RETURN_TRANSITIONS[r.status].includes(status)) throw new UserError(`A return can't go from ${r.status} to ${status}.`);
    const qcNote = status === "Received" ? str(note, "Quality check note", { min: 2, max: 1000 }) : undefined;
    const now = new Date().toISOString();
    const data: ReturnRequest = { ...r.data, status, ...(qcNote ? { qcNote, receivedAt: now } : { decidedAt: now }) };
    await db().update(t.returns).set({ status, data }).where(eq(t.returns.id, r.id));
    const [o] = await db().select({ data: t.orders.data, status: t.orders.status }).from(t.orders).where(eq(t.orders.id, r.orderId)).limit(1);
    if (o) await logOrderNote(r.orderId, o.status, `Return ${r.id}: ${status}${qcNote ? ` (check: ${qcNote})` : ""}`, "admin", me.email, me.id);
    if (status === "Approved" || status === "Rejected" || status === "Received") sendMailLater({ to: r.email, ...returnEmail(status, data, o?.data.address?.name) });
    return data;
  });
}

/**
 * Refunds a received return through Stripe (full by default, or part, amount in minor units) and marks it Refunded.
 * The credit note and the customer's refund email follow from Stripe's charge.refunded webhook.
 */
export async function refundReturn(id: string, amountMinor?: number) {
  return act<ReturnRequest>(async () => {
    const me = await requireAdmin();
    const [r] = await db().select().from(t.returns).where(eq(t.returns.id, String(id))).limit(1);
    if (!r) throw new UserError("That return no longer exists.");
    if (r.status !== "Received") throw new UserError("Mark the return as received (with the check note) before refunding it.");
    const refund = await refundOrThrow(r.orderId, amountMinor === undefined || amountMinor === null ? undefined : Number(amountMinor), { type: "admin", userId: me.id, email: me.email }, `return ${r.id}`);
    const data: ReturnRequest = { ...r.data, status: "Refunded", refundMinor: refund.amount, decidedAt: new Date().toISOString() };
    await db().update(t.returns).set({ status: "Refunded", data }).where(eq(t.returns.id, r.id));
    return data;
  });
}

export async function setEnquiryStatus(id: string, status: EnquiryStatus) {
  return act(async () => {
    await requireAdmin();
    if (!["New", "Read", "Replied"].includes(status)) throw new UserError("Unknown status.");
    const [e] = await db().select().from(t.enquiries).where(eq(t.enquiries.id, id)).limit(1);
    if (!e) throw new UserError("That enquiry no longer exists.");
    await db().update(t.enquiries).set({ status, data: { ...e.data, status } }).where(eq(t.enquiries.id, id));
    return null;
  });
}

export async function deleteEnquiry(id: string) {
  return act(async () => {
    await requireAdmin();
    await db().delete(t.enquiries).where(eq(t.enquiries.id, id));
    return null;
  });
}

const PB_STATUSES: readonly PreBookStatus[] = PREBOOK_STATUSES;
export async function setPreBookingStatus(id: string, status: PreBookStatus) {
  return act(async () => {
    await requireAdmin();
    if (!PB_STATUSES.includes(status)) throw new UserError("Unknown status.");
    const [p] = await db().select().from(t.prebookings).where(eq(t.prebookings.id, id)).limit(1);
    if (!p) throw new UserError("That pre-book request no longer exists.");
    await db().update(t.prebookings).set({ status, data: { ...p.data, status } }).where(eq(t.prebookings.id, id));
    if (p.status !== status) {
      const mail = prebookStatusEmail({ ...p.data, status }, status);
      if (mail) sendMailLater({ to: p.data.email, ...mail });
    }
    return null;
  });
}

export async function deletePreBooking(id: string) {
  return act(async () => {
    await requireAdmin();
    await db().delete(t.prebookings).where(eq(t.prebookings.id, id));
    return null;
  });
}

export async function setReviewStatus(id: string, status: ReviewStatus) {
  return act<Review>(async () => {
    await requireAdmin();
    if (!REVIEW_STATUSES.includes(status)) throw new UserError("Unknown status.");
    const [r] = await db().update(t.reviews).set({ status }).where(eq(t.reviews.id, String(id))).returning();
    if (!r) throw new UserError("That review no longer exists.");
    refresh();
    return { ...r.data, status: r.status, verified: r.verified };
  });
}

/** The shop's public reply under a review (empty text removes it). */
export async function replyToReview(id: string, text: string) {
  return act<Review>(async () => {
    await requireAdmin();
    const [r] = await db().select().from(t.reviews).where(eq(t.reviews.id, String(id))).limit(1);
    if (!r) throw new UserError("That review no longer exists.");
    const body = str(text, "Reply", { max: 1000 });
    const data: Review = { ...r.data, reply: body ? { text: body, at: new Date().toISOString() } : undefined };
    await db().update(t.reviews).set({ data }).where(eq(t.reviews.id, r.id));
    refresh();
    return { ...data, status: r.status, verified: r.verified };
  });
}

export async function deleteReview(id: string) {
  return act(async () => {
    await requireAdmin();
    await db().delete(t.reviews).where(eq(t.reviews.id, id));
    refresh();
    return null;
  });
}
