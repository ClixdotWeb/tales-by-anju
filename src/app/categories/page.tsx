import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { byCategory, categories } from "@/lib/books";
import { PageHero } from "@/components/ui";
import { Stagger, RevealItem } from "@/components/Reveal";
import { ArrowRight } from "@/components/Icons";

export const metadata: Metadata = { title: "Categories", description: "Browse books by category: novels, history, stories, self help, romance, kids, biography, poetry and religion." };

export default function CategoriesPage() {
  return (
    <>
      <PageHero title="Categories" eyebrow="Find your shelf" crumbs={[{ label: "Categories" }]}>
        Nine shelves, hundreds of stories. Pick one and start browsing.
      </PageHero>
      <section className="section container">
        <Stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => {
            const list = byCategory(c.slug);
            return (
              <RevealItem key={c.slug}>
                <Link href={`/category/${c.slug}`} className="group card flex h-full overflow-hidden transition hover:-translate-y-1 hover:shadow-soft">
                  <div className="relative w-2/5 shrink-0 overflow-hidden">
                    <Image src={`/categories/${c.slug}.jpg`} alt="" fill sizes="200px" className="object-cover transition-transform duration-700 group-hover:scale-110" />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="text-2xl font-bold">{c.name}</h2>
                    <p lang="ml" className="text-sm text-muted">{c.nameMl}</p>
                    <p className="mt-2 text-sm text-ink/75">{c.blurb}</p>
                    <p className="mt-auto flex items-center justify-between pt-4 text-sm font-semibold">
                      <span>{list.length} books</span>
                      <span className="inline-flex items-center gap-1 text-gold-dark">Browse <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" /></span>
                    </p>
                  </div>
                </Link>
              </RevealItem>
            );
          })}
        </Stagger>
      </section>
    </>
  );
}
