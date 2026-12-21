import { cronAuthorized, cronDenied } from "@/lib/server/cron";
import { expireOverdueOrders } from "@/lib/server/payments";
import { revalidateTag } from "next/cache";
import { STORE_TAG } from "@/lib/server/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Releases unpaid orders past their payment window (stock back, Cancelled). Run every 15 minutes. */
export async function POST(req: Request) {
  if (!cronAuthorized(req)) return cronDenied();
  const result = await expireOverdueOrders();
  if (result.released || result.paid) revalidateTag(STORE_TAG);
  console.log(`[cron] expire-orders ${JSON.stringify(result)}`);
  return Response.json(result);
}
