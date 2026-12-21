import { unsubscribe } from "@/lib/server/jobs";
import { site } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Unsubscribe from marketing email. Mail apps call this directly ("one-click", RFC 8058); the /unsubscribe page posts here
 * from its button. The answer is the same whether or not the email/token matched.
 */
export async function POST(req: Request) {
  const u = new URL(req.url);
  await unsubscribe(u.searchParams.get("e") ?? "", u.searchParams.get("t") ?? "");
  const fromPage = (req.headers.get("content-type") ?? "").includes("application/x-www-form-urlencoded") && (await req.text()).includes("confirm=1");
  return fromPage ? Response.redirect(`${site.url}/unsubscribe?done=1`, 303) : Response.json({ ok: true });
}
