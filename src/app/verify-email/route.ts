import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/server/db";
import { emailTokens, users } from "@/lib/server/schema";
import { findEmailToken } from "@/lib/server/auth";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

/** The link in the "confirm your email" message. Opening it marks the address as confirmed. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  let ok = false;
  try {
    const tok = await findEmailToken(token, "verify");
    if (tok) {
      const done = await db().update(users).set({ emailVerifiedAt: new Date() }).where(and(eq(users.id, tok.userId), eq(users.email, tok.email))).returning({ id: users.id });
      ok = done.length > 0;
      if (ok) await db().delete(emailTokens).where(eq(emailTokens.userId, tok.userId));
    }
  } catch (e) {
    console.error("[verify-email]", (e as Error).message);
  }
  // Use the public address, not the one the proxy forwarded to us.
  return NextResponse.redirect(new URL(`/account?verified=${ok ? 1 : 0}`, site.url));
}
