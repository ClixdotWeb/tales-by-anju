import { cronAuthorized, cronDenied } from "@/lib/server/cron";
import { sendCartReminders } from "@/lib/server/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One reminder per abandoned cart (consenting, signed-in customers). Run hourly. */
export async function POST(req: Request) {
  if (!cronAuthorized(req)) return cronDenied();
  const result = await sendCartReminders();
  console.log(`[cron] abandoned-carts ${JSON.stringify(result)}`);
  return Response.json(result);
}
