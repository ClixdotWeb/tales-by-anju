import type { Metadata } from "next";
import { categories, getCategory } from "@/lib/books";
import CategoryBody from "@/components/shop/CategoryHero";

type Props = { params: Promise<{ slug: string }> };

// Built-in categories are pre-rendered; other slugs are rendered on request so categories
// added in the admin (stored in the browser) also get a page.
export const dynamicParams = true;

export function generateStaticParams() {
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = getCategory((await params).slug);
  if (!c) return { title: "Category" };
  return { title: `${c.name} books`, description: `${c.blurb} Shop ${c.name.toLowerCase()} books in Malayalam and English at Tales by Anju.` };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  return <CategoryBody slug={slug} seed={getCategory(slug)} />;
}
