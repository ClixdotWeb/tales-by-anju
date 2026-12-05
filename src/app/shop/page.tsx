import type { Metadata } from "next";
import { Suspense } from "react";
import ShopView from "@/components/shop/ShopView";
import { PageHero } from "@/components/ui";
import { getSnapshot } from "@/lib/server/data";

export const metadata: Metadata = {
  title: "Shop all books",
  description: "Browse every Malayalam, English and Hindi book at Tales by Anju. Filter by category, author, language, format and price.",
};

export default async function ShopPage() {
  const { books } = await getSnapshot();
  return (
    <>
      <PageHero title="Shop all books" eyebrow={`${books.length} titles and counting`} crumbs={[{ label: "Shop" }]}>
        Novels, history, poetry, picture books and more, hand-picked and shipped from Kochi.
      </PageHero>
      <Suspense fallback={<div className="container min-h-[100vh] py-12" aria-busy="true" />}>
        <ShopView />
      </Suspense>
    </>
  );
}
