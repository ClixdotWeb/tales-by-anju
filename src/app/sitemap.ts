import type { MetadataRoute } from "next";
import { books, categories } from "@/lib/books";
import { policies, site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes = ["", "/about", "/shop", "/categories", "/pre-order", "/gallery", "/contact"].map((p) => ({
    url: `${site.url}${p}`, lastModified: now, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7,
  }));
  return [
    ...staticRoutes,
    ...categories.map((c) => ({ url: `${site.url}/category/${c.slug}`, lastModified: now, priority: 0.6 })),
    ...books.map((b) => ({ url: `${site.url}/book/${b.slug}`, lastModified: now, priority: 0.8 })),
    ...policies.map((p) => ({ url: `${site.url}/policies/${p.slug}`, lastModified: now, priority: 0.3 })),
  ];
}
