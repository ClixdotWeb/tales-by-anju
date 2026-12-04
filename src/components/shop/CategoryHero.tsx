"use client";

import Link from "next/link";
import { Suspense } from "react";
import type { Category } from "@/lib/types";
import { useCategory, useHydrated } from "@/lib/store";
import { PageHero } from "../ui";
import ShopView from "./ShopView";

/**
 * Category page body. Built-in categories get their data from the server (seed); admin edits and
 * categories added in the admin (stored in this browser) are read on the client.
 */
export default function CategoryBody({ slug, seed }: { slug: string; seed?: Category }) {
  const live = useCategory(slug);
  const hydrated = useHydrated((s) => s.hydrated);
  const c = live ?? seed;

  if (!c) {
    if (!hydrated) return <div className="container py-24"><div className="skeleton mx-auto h-64 max-w-3xl" /></div>;
    return (
      <section className="container py-24 text-center">
        <h1 className="text-4xl font-bold">We couldn&apos;t find that category</h1>
        <p className="mt-3 text-muted">It may have been renamed or removed.</p>
        <Link href="/categories" className="btn-gold mt-6">See all categories</Link>
      </section>
    );
  }
  return (
    <>
      <PageHero title={c.name} eyebrow={c.nameMl || undefined} crumbs={[{ href: "/categories", label: "Categories" }, { label: c.name }]}>
        {c.blurb}
      </PageHero>
      <Suspense fallback={<div className="container min-h-[100vh] py-12" aria-busy="true" />}>
        <ShopView fixedCategory={c.slug} />
      </Suspense>
    </>
  );
}
