import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/server/auth";
import { clientIp } from "@/lib/server/ip";

export const dynamic = "force-dynamic";

/**
 * Admin-only check of TRUSTED_PROXY_HOPS after a deploy: shows the X-Forwarded-For chain this request arrived with and
 * the address the rate limiter will use. Open it from your own phone/computer: `ipUsed` should be YOUR public IP
 * (compare with https://ifconfig.me), not a proxy or Cloudflare address. See docs/PROXY.md.
 */
export async function GET() {
  const me = await getCurrentUser();
  if (me?.role !== "admin") return new Response("Not found", { status: 404 });
  const h = await headers();
  const xff = h.get("x-forwarded-for");
  return Response.json({
    xForwardedFor: xff,
    entries: (xff ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    trustedProxyHops: Number(process.env.TRUSTED_PROXY_HOPS ?? 1),
    ipUsed: clientIp(xff),
    xRealIp: h.get("x-real-ip"),
    cfConnectingIp: h.get("cf-connecting-ip"),
  });
}
