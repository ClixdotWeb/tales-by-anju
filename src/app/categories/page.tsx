import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import { CategoryCards } from "@/components/CategoryLists";

export const metadata: Metadata = { title: "Categories", description: "Browse books by category: novels, history, stories, self help, romance, kids, biography, poetry and religion." };

export default function CategoriesPage() {
  return (
    <>
      <PageHero title="Categories" eyebrow="Find your shelf" crumbs={[{ label: "Categories" }]}>
        Every shelf in the shop. Pick one and start browsing.
      </PageHero>
      <section className="section container">
        <CategoryCards />
      </section>
    </>
  );
}
