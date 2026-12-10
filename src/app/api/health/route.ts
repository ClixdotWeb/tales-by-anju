import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, dbUsable } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/**
 * For Coolify's health check and uptime monitors. Always 200 while the app itself is running
 * (the shop keeps serving its read-only catalogue if the database is down); `db` says whether orders can be taken.
 */
export async function GET() {
  let dbUp = false;
  if (dbUsable()) {
    try {
      await Promise.race([db().execute(sql`select 1`), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 2000))]);
      dbUp = true;
    } catch {
      dbUp = false;
    }
  }
  return NextResponse.json({ status: "ok", db: dbUp ? "up" : "down" }, { headers: { "Cache-Control": "no-store" } });
}
