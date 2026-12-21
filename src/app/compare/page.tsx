"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Book } from "@/lib/types";
import { useCatalog, useCategories, useShop, useHydrated } from "@/lib/store";
import { useCartActions, usePrice } from "@/lib/hooks";
import BookCover from "@/components/BookCover";
import { EmptyState, PageHero, Stars } from "@/components/ui";
import { Close } from "@/components/Icons";

export default function ComparePage() {
  const ids = useShop((s) => s.compare);
  const remove = useShop((s) => s.removeCompare);
  const hydrated = useHydrated((s) => s.hydrated);
  const catalog = useCatalog();
  const cats = useCategories();
  const price = usePrice();
  const actions = useCartActions();
  const list = ids.map((id) => catalog.find((b) => b.id === id)).filter((b): b is Book => !!b);

  const rows: [string, (b: Book) => ReactNode][] = [
    ["Price", (b) => <span className="font-semibold">{price(b.price)}{b.compareAt && <s className="ml-2 text-xs text-muted">{price(b.compareAt)}</s>}</span>],
    ["Rating", (b) => (b.reviewCount ? <Stars rating={b.rating} count={b.reviewCount} /> : <span className="text-sm text-muted">No reviews yet</span>)],
    ["Author", (b) => b.author],
    ["Category", (b) => cats.find((c) => c.slug === b.category)?.name],
    ["Language", (b) => b.language],
    ["Format", (b) => b.format],
    ["Pages", (b) => b.pages],
    ["Publisher", (b) => b.publisher],
    ["Published", (b) => new Date(b.publishedAt).getFullYear()],
    ["Availability", (b) => (b.status === "in_stock" ? "In stock" : b.status === "preorder" ? "Pre-order" : "Out of stock")],
    ["Signed copy", (b) => (b.signed ? "Yes ✍" : "No")],
    ["ISBN", (b) => <span className="font-mono text-xs">{b.isbn}</span>],
  ];

  return (
    <>
      <PageHero title="Compare books" eyebrow="Side by side" crumbs={[{ label: "Compare" }]}>Compare up to 4 books at a time.</PageHero>
      <section className="container py-10">
        {!hydrated ? <div className="skeleton h-96" /> : list.length === 0 ? (
          <EmptyState title="Nothing to compare yet" text="Use the compare icon on any book card to add it here." cta={{ href: "/shop", label: "Browse books" }} />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] table-fixed text-sm">
              <caption className="sr-only">Book comparison</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-36 p-4 text-left align-bottom text-xs uppercase tracking-wider text-muted">{list.length}/4 books</th>
                  {list.map((b) => (
                    <th key={b.id} scope="col" className="relative p-4 align-top font-normal">
                      <button onClick={() => remove(b.id)} className="icon-btn absolute right-2 top-2 h-8 w-8 bg-page" aria-label={`Remove ${b.titleEn ?? b.title} from compare`}><Close size={14} /></button>
                      <Link href={`/book/${b.slug}`} className="mx-auto block w-24"><BookCover book={b} sizes="96px" /></Link>
                      <Link href={`/book/${b.slug}`} className="mt-3 block font-serif text-base font-semibold hover:text-gold-dark">{b.titleEn ?? b.title}</Link>
                      <button onClick={() => actions.add(b)} disabled={b.status === "out_of_stock"} className="btn-outline btn-sm mt-3">{b.status === "preorder" ? "Pre-order" : "Add to cart"}</button>
                    </th>
                  ))}
                  {Array.from({ length: 4 - list.length }, (_, i) => (
                    <td key={i} className="p-4 text-center align-middle">
                      <Link href="/shop" className="grid aspect-[2/3] w-24 mx-auto place-items-center rounded-xl border-2 border-dashed border-ink/15 text-xs text-muted hover:border-gold">+ Add book</Link>
                    </td>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {rows.map(([label, fn]) => (
                  <tr key={label} className="even:bg-page/30">
                    <th scope="row" className="p-4 text-left text-xs font-semibold uppercase tracking-wider text-muted">{label}</th>
                    {list.map((b) => <td key={b.id} className="p-4 text-center">{fn(b)}</td>)}
                    {Array.from({ length: 4 - list.length }, (_, i) => <td key={i} />)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
