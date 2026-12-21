import { cronAuthorized, cronDenied } from "@/lib/server/cron";
import { sendLowStockEmail } from "@/lib/server/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Emails the shop the books at or below LOW_STOCK_THRESHOLD. Run daily (no email when nothing is low). */
export async function POST(req: Request) {
  if (!cronAuthorized(req)) return cronDenied();
  const result = await sendLowStockEmail();
  console.log(`[cron] low-stock ${JSON.stringify(result)}`);
  return Response.json(result);
}
