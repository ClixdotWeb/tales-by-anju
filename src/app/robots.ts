import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
import { siteNoindex } from "@/lib/noindex";

// Read per request, so SITE_NOINDEX works without a rebuild.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  // Staging: keep every crawler out.
  if (siteNoindex()) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/checkout", "/cart", "/api/", "/unsubscribe"] }],
    sitemap: `${site.url}/sitemap.xml`,
  };
}
