import type { Metadata } from "next";
import { Suspense } from "react";
import ShopView from "@/components/shop/ShopView";
import { PageHero } from "@/components/ui";

type Props = { searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = (await searchParams).q;
  return { title: q ? `Search: ${q}` : "Search", robots: { index: false } };
}

export default async function SearchPage({ searchParams }: Props) {
  const q = ((await searchParams).q ?? "").trim();
  return (
    <>
      <PageHero title={q ? `Results for “${q}”` : "Search"} crumbs={[{ label: "Search" }]}>
        {q ? "Matching titles, authors and categories." : "Use the search icon in the header to find a title, author or topic."}
      </PageHero>
      <Suspense fallback={<div className="container min-h-[100vh] py-12" aria-busy="true" />}>
        <ShopView key={q} query={q} />
      </Suspense>
    </>
  );
}
