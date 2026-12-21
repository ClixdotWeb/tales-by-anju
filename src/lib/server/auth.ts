import crypto from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db, dbUsable } from "./db";
import { emailTokens, rateLimits, sessions, users } from "./schema";
import type { User } from "../types";
import { site } from "../site";
import { clientIp } from "./ip";

const COOKIE = "tba_session";
const SESSION_DAYS = 30;
const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

/** A message that is safe to show to the person (everything else is logged and hidden). */
export class UserError extends Error {}

/** Cookies get the Secure flag when the request came in over https (via the proxy) or the site's own URL is https. */
export async function isHttps() {
  const h = await headers();
  return h.get("x-forwarded-proto") === "https" || site.url.startsWith("https://");
}

export async function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db().insert(sessions).values({ id: sha256(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: await isHttps(), path: "/", expires: expiresAt });
  // Housekeeping: drop expired sessions and links now and then.
  if (Math.random() < 0.05) {
    await db().delete(sessions).where(lt(sessions.expiresAt, new Date()));
    await db().delete(emailTokens).where(lt(emailTokens.expiresAt, new Date()));
  }
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db().delete(sessions).where(eq(sessions.id, sha256(token)));
  jar.delete(COOKIE);
}

/** The signed-in person for this request, or null. Cached per request. `verified` = they have confirmed their email address. */
export const getCurrentUser = cache(async (): Promise<(User & { id: number; verified: boolean; twoFactor: boolean }) | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !dbUsable()) return null;
  try {
    const rows = await db()
      .select({ id: users.id, name: users.name, email: users.email, role: users.role, verifiedAt: users.emailVerifiedAt, totp: users.totpSecret })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date())))
      .limit(1);
    const r = rows[0];
    return r ? { id: r.id, name: r.name, email: r.email, role: r.role, verified: !!r.verifiedAt, twoFactor: !!r.totp } : null;
  } catch (e) {
    console.error("[db] Couldn't check the login session:", (e as Error).message);
    return null;
  }
});

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) throw new UserError("Please log in again.");
  return u;
}

/** Like requireUser, but also needs a confirmed email, so nobody can read orders by signing up with someone else's address. */
export async function requireVerifiedUser() {
  const u = await requireUser();
  if (!u.verified) throw new UserError("Please confirm your email address first. We sent you a link when you signed up.");
  return u;
}

/** ADMIN_2FA_REQUIRED=true: the admin must use two-factor sign-in before the dashboard works. */
export const admin2faRequired = () => process.env.ADMIN_2FA_REQUIRED === "true";
export const ADMIN_2FA_SETUP = "Two-factor sign-in is required for the admin. Set it up on the admin page first.";

/** The signed-in admin. With ADMIN_2FA_REQUIRED, only an admin who has set up two-factor sign-in (unless `forSetup`). */
export async function requireAdmin(opts: { forSetup?: boolean } = {}) {
  const u = await getCurrentUser();
  if (!u || u.role !== "admin") throw new UserError("Only the shop admin can do that. Please log in again.");
  if (!opts.forSetup && admin2faRequired() && !u.twoFactor) throw new UserError(ADMIN_2FA_SETUP);
  return u;
}

/* ---------- one-time email links (confirm address, reset password) ---------- */
const TOKEN_HOURS = { verify: 48, reset: 1 } as const;

/** Creates a link token, stores only its hash, and returns the secret to put in the email. */
export async function issueEmailToken(userId: number, kind: "verify" | "reset", email: string) {
  const token = crypto.randomBytes(32).toString("base64url");
  await db().delete(emailTokens).where(and(eq(emailTokens.userId, userId), eq(emailTokens.kind, kind)));
  await db().insert(emailTokens).values({ id: sha256(token), userId, kind, email, expiresAt: new Date(Date.now() + TOKEN_HOURS[kind] * 3_600_000) });
  return token;
}

/** Looks a link token up (without using it up). Null when unknown or expired. */
export async function findEmailToken(token: string, kind: "verify" | "reset") {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const [row] = await db().select().from(emailTokens).where(and(eq(emailTokens.id, sha256(token)), eq(emailTokens.kind, kind), gt(emailTokens.expiresAt, new Date()))).limit(1);
  return row ?? null;
}

export const emailLink = (path: string, token: string) => `${site.url}${path}?token=${encodeURIComponent(token)}`;

/* ---------- rate limits for login, sign-up and public forms ----------
 * Counted in Postgres (rate_limits), so they hold across restarts and every app instance. If the database can't be
 * reached, an in-memory counter in this process takes over so the limits never silently disappear. */
const TOO_MANY = "Too many attempts. Please wait a while and try again.";
const memory = new Map<string, { n: number; reset: number }>();
function memoryHit(k: string, windowMs: number) {
  const now = Date.now();
  const h = memory.get(k);
  if (!h || h.reset < now) {
    memory.set(k, { n: 1, reset: now + windowMs });
    if (memory.size > 5000) for (const [kk, v] of memory) if (v.reset < now) memory.delete(kk);
    return 1;
  }
  return ++h.n;
}

/** One more hit on `rawKey`; throws when it is over `max` in the window. */
async function hit(rawKey: string, max: number, windowMs: number) {
  const key = sha256(rawKey); // never store an IP or email as such
  let n: number;
  try {
    if (!dbUsable()) throw new Error("database not ready");
    const seconds = Math.ceil(windowMs / 1000);
    const [r] = await db().execute<{ count: number }>(sql`
      insert into ${rateLimits} (key, count, reset_at) values (${key}, 1, now() + make_interval(secs => ${seconds}))
      on conflict (key) do update set
        count = case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end,
        reset_at = case when ${rateLimits.resetAt} < now() then now() + make_interval(secs => ${seconds}) else ${rateLimits.resetAt} end
      returning count`);
    n = Number(r.count);
    if (Math.random() < 0.01) void db().delete(rateLimits).where(lt(rateLimits.resetAt, new Date())).catch(() => {});
  } catch {
    n = memoryHit(key, windowMs);
  }
  if (n > max) throw new UserError(TOO_MANY);
}

/** Limits one visitor (by IP, counted from the right of X-Forwarded-For so it can't be faked) per `key`. */
export async function rateLimit(key: string, max = 8, windowMs = 15 * 60_000) {
  const ip = clientIp((await headers()).get("x-forwarded-for"));
  await hit(`${ip}|${key}`, max, windowMs);
}

/** Limits everybody together per `key` (for example one account's login), whatever IP they come from. */
export async function rateLimitAll(key: string, max = 10, windowMs = 15 * 60_000) {
  await hit(`all|${key}`, max, windowMs);
}
