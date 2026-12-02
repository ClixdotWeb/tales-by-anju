import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ShopView from "@/components/shop/ShopView";
import { PageHero } from "@/components/ui";
import { categories, getCategory } from "@/lib/books";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = getCategory((await params).slug);
  if (!c) return {};
  return { title: `${c.name} books`, description: `${c.blurb} Shop ${c.name.toLowerCase()} books in Malayalam and English at Tales by Anju.` };
}

export default async function CategoryPage({ params }: Props) {
  const c = getCategory((await params).slug);
  if (!c) notFound();
  return (
    <>
      <PageHero title={c.name} eyebrow={c.nameMl} crumbs={[{ href: "/categories", label: "Categories" }, { label: c.name }]}>
        {c.blurb}
      </PageHero>
      <Suspense fallback={<div className="container min-h-[100vh] py-12" aria-busy="true" />}>
        <ShopView fixedCategory={c.slug} />
      </Suspense>
    </>
  );
}
