import { cronAuthorized, cronDenied } from "@/lib/server/cron";
import { sendReviewRequests } from "@/lib/server/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Emails review requests for orders delivered REVIEW_REQUEST_DAYS ago (once per order). Run daily. */
export async function POST(req: Request) {
  if (!cronAuthorized(req)) return cronDenied();
  const result = await sendReviewRequests();
  console.log(`[cron] review-requests ${JSON.stringify(result)}`);
  return Response.json(result);
}
