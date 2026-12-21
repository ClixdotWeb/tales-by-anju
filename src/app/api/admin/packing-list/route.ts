import { and, desc, eq, inArray } from "drizzle-orm";
import { getCurrentUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import * as t from "@/lib/server/schema";
import { orderCols, toOrder } from "@/lib/server/data";
import { bookWeight, csvCell } from "@/lib/shop";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Packing list as CSV (admin only): ?ids=TBA-A,TBA-B for chosen orders, otherwise every paid order waiting to be
 * packed (Confirmed). One row per order with the address, items and parcel weight.
 */
export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (me?.role !== "admin") return new Response("Not found", { status: 404 });
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 500);
  const rows = await db().select(orderCols).from(t.orders)
    .where(ids.length ? inArray(t.orders.id, ids) : and(eq(t.orders.status, "Confirmed"), eq(t.orders.paymentStatus, "paid")))
    .orderBy(desc(t.orders.createdAt)).limit(500);
  const bookIds = [...new Set(rows.flatMap((r) => r.data.items.map((i) => i.id)))];
  const books = bookIds.length ? await db().select({ id: t.books.id, data: t.books.data }).from(t.books).where(inArray(t.books.id, bookIds)) : [];
  const head = ["Order", "Date", "Status", "Name", "Phone", "Address 1", "Address 2", "City", "State", "Postcode", "Country", "Items", "Copies", "Weight (g)", "Shipping", "Note"];
  const lines = rows.map(toOrder).map((o) => {
    const grams = o.items.reduce((g, i) => g + bookWeight(books.find((b) => b.id === i.id)?.data ?? { format: "Paperback" }) * i.qty, 0);
    return [o.id, o.createdAt.slice(0, 10), o.status, o.address.name, o.address.phone, o.address.line1, o.address.line2 ?? "", o.address.city, o.address.state, o.address.postcode, o.address.country,
      o.items.map((i) => `${i.title} x${i.qty}`).join("; "), o.items.reduce((n, i) => n + i.qty, 0), grams, o.shippingMethod, o.notes ?? ""].map(csvCell).join(",");
  });
  // BOM so Excel opens UTF-8 (Malayalam titles) correctly.
  const body = "﻿" + [head.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n";
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="packing-list-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "private, no-store" } });
}
