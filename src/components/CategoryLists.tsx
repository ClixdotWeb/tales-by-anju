"use client";

import Link from "next/link";
import Image from "next/image";
import { categoryImage, useCatalog, useCategories } from "@/lib/store";
import { Stagger, RevealItem } from "./Reveal";
import { ArrowRight } from "./Icons";

/** Home page: round category photos (swipe row on phones). Includes categories added in admin. */
export function TopCategoriesRow() {
  const cats = useCategories();
  const catalog = useCatalog();
  return (
    <Stagger className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-x-4 sm:gap-y-8 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-9">
      {cats.map((c) => (
        <RevealItem key={c.slug} className="w-[27%] shrink-0 snap-start sm:w-auto">
          <Link href={`/category/${c.slug}`} className="group flex flex-col items-center text-center">
            <span className="relative block aspect-square w-full max-w-[128px] overflow-hidden rounded-full bg-page ring-2 ring-transparent ring-offset-4 ring-offset-cream transition-all duration-300 group-hover:ring-gold">
              <Image src={categoryImage(c)} alt="" fill sizes="128px" className="object-cover transition-transform duration-500 group-hover:scale-110" />
            </span>
            <span className="mt-3 text-sm font-semibold text-ink group-hover:text-gold-dark">{c.name}</span>
            <span className="text-xs text-muted">{catalog.filter((b) => b.category === c.slug).length} books</span>
          </Link>
        </RevealItem>
      ))}
    </Stagger>
  );
}

/** Categories page grid. */
export function CategoryCards() {
  const cats = useCategories();
  const catalog = useCatalog();
  return (
    <Stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {cats.map((c) => (
        <RevealItem key={c.slug}>
          <Link href={`/category/${c.slug}`} className="group card flex h-full overflow-hidden transition hover:-translate-y-1 hover:shadow-soft">
            <div className="relative w-2/5 shrink-0 overflow-hidden">
              <Image src={categoryImage(c)} alt="" fill sizes="200px" className="object-cover transition-transform duration-700 group-hover:scale-110" />
            </div>
            <div className="flex flex-1 flex-col p-5">
              <h2 className="text-2xl font-bold">{c.name}</h2>
              {c.nameMl && <p lang="ml" className="text-sm text-muted">{c.nameMl}</p>}
              <p className="mt-2 text-sm text-ink/75">{c.blurb}</p>
              <p className="mt-auto flex items-center justify-between pt-4 text-sm font-semibold">
                <span>{catalog.filter((b) => b.category === c.slug).length} books</span>
                <span className="inline-flex items-center gap-1 text-gold-dark">Browse <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" /></span>
              </p>
            </div>
          </Link>
        </RevealItem>
      ))}
    </Stagger>
  );
}

/** Footer category links. */
export function FooterCategoryLinks({ className }: { className: string }) {
  const cats = useCategories();
  return (
    <>
      {cats.map((c) => <li key={c.slug}><Link href={`/category/${c.slug}`} className={className}>{c.name}</Link></li>)}
    </>
  );
}
