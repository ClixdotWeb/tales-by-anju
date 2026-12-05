import type { Metadata } from "next";
import { getCategory } from "@/lib/books";
import { getSnapshot } from "@/lib/server/data";
import CategoryBody from "@/components/shop/CategoryHero";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = getCategory((await getSnapshot()).categories, (await params).slug);
  if (!c) return { title: "Category" };
  return { title: `${c.name} books`, description: `${c.blurb} Shop ${c.name.toLowerCase()} books in Malayalam and English at Tales by Anju.` };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  return <CategoryBody slug={slug} seed={getCategory((await getSnapshot()).categories, slug)} />;
}
