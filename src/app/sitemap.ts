import type { MetadataRoute } from "next";
import { getSnapshot } from "@/lib/server/data";
import { policies, site } from "@/lib/site";
import { siteNoindex } from "@/lib/noindex";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (siteNoindex()) return [];
  const { books, categories } = await getSnapshot();
  const now = new Date();
  const staticRoutes = ["", "/about", "/shop", "/categories", "/pre-order", "/gallery", "/contact", "/faq"].map((p) => ({
    url: `${site.url}${p}`, lastModified: now, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7,
  }));
  return [
    ...staticRoutes,
    ...categories.map((c) => ({ url: `${site.url}/category/${c.slug}`, lastModified: now, priority: 0.6 })),
    ...books.map((b) => ({ url: `${site.url}/book/${b.slug}`, lastModified: now, priority: 0.8 })),
    ...policies.map((p) => ({ url: `${site.url}/policies/${p.slug}`, lastModified: new Date(`${p.updated}T00:00:00Z`), priority: 0.3 })),
  ];
}
