import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, dbUsable } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/**
 * For uptime monitors: 200 when the app and its database work; 503 when the database is down (the site then shows its
 * maintenance page), so the monitor alerts. Container health checks should use /api/health?live=1 instead.
 */
export async function GET(req: Request) {
  // ?live=1: only "is the app process up?" (for Docker/Coolify container checks: restarting can't fix a database outage).
  if (new URL(req.url).searchParams.get("live") === "1") return NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  let dbUp = false;
  if (dbUsable()) {
    try {
      await Promise.race([db().execute(sql`select 1`), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 2000))]);
      dbUp = true;
    } catch {
      dbUp = false;
    }
  }
  return NextResponse.json({ status: dbUp ? "ok" : "degraded", db: dbUp ? "up" : "down" }, { status: dbUp ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
