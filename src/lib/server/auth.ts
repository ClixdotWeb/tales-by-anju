import crypto from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, dbUsable } from "./db";
import { sessions, users } from "./schema";
import type { User } from "../types";

const COOKIE = "tba_session";
const SESSION_DAYS = 30;
const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

/** A message that is safe to show to the person (everything else is logged and hidden). */
export class UserError extends Error {}

async function isHttps() {
  const h = await headers();
  return h.get("x-forwarded-proto") === "https";
}

export async function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db().insert(sessions).values({ id: sha256(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: await isHttps(), path: "/", expires: expiresAt });
  // Housekeeping: drop expired sessions now and then.
  if (Math.random() < 0.05) await db().delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db().delete(sessions).where(eq(sessions.id, sha256(token)));
  jar.delete(COOKIE);
}

/** The signed-in person for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<(User & { id: number }) | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !dbUsable()) return null;
  try {
    const rows = await db()
      .select({ id: users.id, name: users.name, email: users.email, role: users.role })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date())))
      .limit(1);
    return rows[0] ?? null;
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

export async function requireAdmin() {
  const u = await getCurrentUser();
  if (!u || u.role !== "admin") throw new UserError("Only the shop admin can do that. Please log in again.");
  return u;
}

/* ---------- simple in-memory rate limit for login / sign-up ---------- */
const hits = new Map<string, { n: number; reset: number }>();
export async function rateLimit(key: string, max = 8, windowMs = 15 * 60_000) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const k = `${ip}|${key}`;
  const now = Date.now();
  const h = hits.get(k);
  if (!h || h.reset < now) {
    hits.set(k, { n: 1, reset: now + windowMs });
    if (hits.size > 5000) for (const [kk, v] of hits) if (v.reset < now) hits.delete(kk);
    return;
  }
  h.n++;
  if (h.n > max) throw new UserError("Too many attempts. Please wait 15 minutes and try again.");
}
