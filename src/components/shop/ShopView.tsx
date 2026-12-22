"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import type { Book } from "@/lib/types";
import { useCatalog, useCategories, useHydrated } from "@/lib/store";
import { authorsOf, discountPct, search, sortBooks, sortOptions, type SortKey } from "@/lib/books";
import { usePrice } from "@/lib/hooks";
import { shopCurrency } from "@/lib/currency";
import ProductCard, { ProductCardSkeleton } from "../ProductCard";
import Overlay from "../Overlay";
import Select from "../Select";
import { EmptyState, Stars } from "../ui";
import { Close, Filter, Grid, List, ChevronDown } from "../Icons";

type Filters = {
  category: string[];
  author: string[];
  language: string[];
  format: string[];
  availability: string[];
  minRating: number;
  discounted: boolean;
  signed: boolean;
  price: [number, number];
};

const PAGE = 12;
const LANGS = ["Malayalam", "English", "Hindi"];
const FORMATS = ["Paperback", "Hardcover", "eBook"];
const AVAIL = [{ v: "in_stock", l: "In stock" }, { v: "preorder", l: "Pre-order" }];
const list = (p: string | null) => (p ? p.split(",").filter(Boolean) : []);

function Group({ title, children, open = true }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
  <details open={open} className="group border-b border-ink/10 py-4">
    <summary className="flex cursor-pointer list-none items-center justify-between font-serif text-base font-semibold">
      {title}
      <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
    </summary>
    <div className="mt-3 space-y-2">{children}</div>
  </details>
  );
}
function Check({ checked, onChange, label, n, lang }: { checked: boolean; onChange: () => void; label: string; n?: number; lang?: string }) {
  return (
  <label className="flex cursor-pointer items-center gap-3 text-sm">
    <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 rounded accent-[#A87A2A]" />
    <span className="flex-1" lang={lang}>{label}</span>
    {n !== undefined && <span className="text-xs text-muted">{n}</span>}
  </label>
  );
}

export default function ShopView({ fixedCategory, query, preorderOnly }: { fixedCategory?: string; query?: string; preorderOnly?: boolean }) {
  const params = useSearchParams();
  const catalog = useCatalog();
  const categories = useCategories();
  const allAuthors = useMemo(() => authorsOf(catalog), [catalog]);
  const hydrated = useHydrated((s) => s.hydrated);
  const price = usePrice();

  const base = useMemo(() => {
    let l: Book[] = query !== undefined ? search(catalog, categories, query, 999).map((b) => catalog.find((c) => c.id === b.id)!).filter(Boolean) : catalog;
    if (fixedCategory) l = l.filter((b) => b.category === fixedCategory);
    if (preorderOnly) l = l.filter((b) => b.status === "preorder");
    return l;
  }, [catalog, fixedCategory, query, preorderOnly]);

  // Slider scale in the shop currency: rupee prices run to the hundreds, pound/euro prices to tens.
  const scale = shopCurrency() === "INR" ? { floor: 1000, round: 50, step: 10 } : { floor: 20, round: 5, step: 1 };
  const maxPrice = useMemo(() => Math.ceil(Math.max(scale.floor, ...base.map((b) => b.price)) / scale.round) * scale.round, [base, scale.floor, scale.round]);

  const initial = (): Filters => ({
    category: list(params.get("category")),
    author: list(params.get("author")),
    language: list(params.get("lang")),
    format: list(params.get("format")),
    availability: list(params.get("avail")),
    minRating: Number(params.get("rating") || 0),
    discounted: params.get("sale") === "1",
    signed: params.get("signed") === "1",
    price: [Number(params.get("min") || 0), Number(params.get("max") || maxPrice)],
  });

  const [f, setF] = useState<Filters>(initial);
  const [sort, setSort] = useState<SortKey>((params.get("sort") as SortKey) || "featured");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [shown, setShown] = useState(PAGE);
  const [drawer, setDrawer] = useState(false);

  // Re-read when URL changes via a link (e.g. author link while already on /shop)
  const paramKey = params.toString();
  useEffect(() => { setF(initial()); setSort((params.get("sort") as SortKey) || "featured"); setShown(PAGE); }, [paramKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync state to URL (shareable filtered links) without a navigation
  useEffect(() => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (f.category.length) p.set("category", f.category.join(","));
    if (f.author.length) p.set("author", f.author.join(","));
    if (f.language.length) p.set("lang", f.language.join(","));
    if (f.format.length) p.set("format", f.format.join(","));
    if (f.availability.length) p.set("avail", f.availability.join(","));
    if (f.minRating) p.set("rating", String(f.minRating));
    if (f.discounted) p.set("sale", "1");
    if (f.signed) p.set("signed", "1");
    if (f.price[0] > 0) p.set("min", String(f.price[0]));
    if (f.price[1] < maxPrice) p.set("max", String(f.price[1]));
    if (sort !== "featured") p.set("sort", sort);
    const qs = p.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url);
  }, [f, sort, query, maxPrice]);

  const results = useMemo(() => {
    const r = base.filter((b) =>
      (!f.category.length || f.category.includes(b.category)) &&
      (!f.author.length || f.author.includes(b.authorSlug)) &&
      (!f.language.length || f.language.includes(b.language)) &&
      (!f.format.length || f.format.includes(b.format)) &&
      (!f.availability.length || f.availability.includes(b.status)) &&
      (!f.minRating || b.rating >= f.minRating) &&
      (!f.discounted || discountPct(b) > 0) &&
      (!f.signed || b.signed) &&
      b.price >= f.price[0] && b.price <= f.price[1]
    );
    return query !== undefined && sort === "featured" ? r : sortBooks(r, sort);
  }, [base, f, sort, query]);

  const toggle = (key: "category" | "author" | "language" | "format" | "availability", v: string) => {
    setShown(PAGE);
    setF((s) => ({ ...s, [key]: s[key].includes(v) ? s[key].filter((x) => x !== v) : [...s[key], v] }));
  };
  const clearAll = () => { setF({ category: [], author: [], language: [], format: [], availability: [], minRating: 0, discounted: false, signed: false, price: [0, maxPrice] }); setShown(PAGE); };

  const chips: { label: string; remove: () => void }[] = [
    ...f.category.map((v) => ({ label: categories.find((c) => c.slug === v)?.name ?? v, remove: () => toggle("category", v) })),
    ...f.author.map((v) => ({ label: allAuthors.find((a) => a.slug === v)?.name ?? v, remove: () => toggle("author", v) })),
    ...f.language.map((v) => ({ label: v, remove: () => toggle("language", v) })),
    ...f.format.map((v) => ({ label: v, remove: () => toggle("format", v) })),
    ...f.availability.map((v) => ({ label: AVAIL.find((a) => a.v === v)!.l, remove: () => toggle("availability", v) })),
    ...(f.minRating ? [{ label: `${f.minRating}★ & up`, remove: () => setF((s) => ({ ...s, minRating: 0 })) }] : []),
    ...(f.discounted ? [{ label: "On sale", remove: () => setF((s) => ({ ...s, discounted: false })) }] : []),
    ...(f.signed ? [{ label: "Signed copies", remove: () => setF((s) => ({ ...s, signed: false })) }] : []),
    ...(f.price[0] > 0 || f.price[1] < maxPrice ? [{ label: `${price(f.price[0])} – ${price(f.price[1])}`, remove: () => setF((s) => ({ ...s, price: [0, maxPrice] })) }] : []),
  ];

  const count = (pred: (b: Book) => boolean) => base.filter(pred).length;

  const filtersUI = (
    <div>
      {!fixedCategory && (
        <Group title="Category">
          {categories.map((c) => <Check key={c.slug} checked={f.category.includes(c.slug)} onChange={() => toggle("category", c.slug)} label={c.name} n={count((b) => b.category === c.slug)} />)}
        </Group>
      )}
      <Group title="Author" open={!!f.author.length}>
        {allAuthors.filter((a) => base.some((b) => b.authorSlug === a.slug)).map((a) => (
          <Check key={a.slug} checked={f.author.includes(a.slug)} onChange={() => toggle("author", a.slug)} label={a.name} n={count((b) => b.authorSlug === a.slug)} />
        ))}
      </Group>
      <Group title="Language">
        {LANGS.map((l) => <Check key={l} checked={f.language.includes(l)} onChange={() => toggle("language", l)} label={l} n={count((b) => b.language === l)} />)}
      </Group>
      <Group title="Format">
        {FORMATS.map((l) => <Check key={l} checked={f.format.includes(l)} onChange={() => toggle("format", l)} label={l} n={count((b) => b.format === l)} />)}
      </Group>
      <Group title="Price">
        <div className="px-1">
          <div className="flex justify-between text-sm font-semibold"><span>{price(f.price[0])}</span><span>{price(f.price[1])}</span></div>
          <div className="relative mt-3 h-6">
            <div className="absolute top-1/2 h-1.5 w-full -translate-y-1/2 rounded-full bg-page" />
            <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gold" style={{ left: `${(f.price[0] / maxPrice) * 100}%`, right: `${100 - (f.price[1] / maxPrice) * 100}%` }} />
            {[0, 1].map((k) => (
              <input
                key={k}
                type="range"
                min={0}
                max={maxPrice}
                step={scale.step}
                value={f.price[k]}
                aria-label={k === 0 ? "Minimum price" : "Maximum price"}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setF((s) => ({ ...s, price: k === 0 ? [Math.min(v, s.price[1] - 10), s.price[1]] : [s.price[0], Math.max(v, s.price[0] + 10)] }));
                }}
                className="pointer-events-none absolute inset-0 w-full appearance-none bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-ink [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-ink [&::-webkit-slider-thumb]:shadow"
              />
            ))}
          </div>
        </div>
      </Group>
      {!preorderOnly && (
        <Group title="Availability">
          {AVAIL.map((a) => <Check key={a.v} checked={f.availability.includes(a.v)} onChange={() => toggle("availability", a.v)} label={a.l} n={count((b) => b.status === a.v)} />)}
        </Group>
      )}
      <Group title="Rating">
        {[4.5, 4, 3].map((r) => (
          <label key={r} className="flex cursor-pointer items-center gap-3 text-sm">
            <input type="radio" name="rating" checked={f.minRating === r} onChange={() => setF((s) => ({ ...s, minRating: r }))} className="h-4 w-4 accent-[#A87A2A]" />
            <Stars rating={r} size={13} /> <span>&amp; up</span>
          </label>
        ))}
        {f.minRating > 0 && <button className="text-xs underline" onClick={() => setF((s) => ({ ...s, minRating: 0 }))}>Any rating</button>}
      </Group>
      <Group title="Offers">
        <Check checked={f.discounted} onChange={() => setF((s) => ({ ...s, discounted: !s.discounted }))} label="On sale / discounted" n={count((b) => discountPct(b) > 0)} />
        <Check checked={f.signed} onChange={() => setF((s) => ({ ...s, signed: !s.signed }))} label="Author signed" n={count((b) => b.signed)} />
      </Group>
    </div>
  );

  return (
    <div className="container py-8 md:py-12">
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-24">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Filters</h2>
              {chips.length > 0 && <button onClick={clearAll} className="text-xs font-semibold underline">Clear all</button>}
            </div>
            {filtersUI}
          </div>
        </aside>

        <div className="min-w-0">
          <div className="flex items-center gap-2 rounded-2xl bg-white px-2 py-2 shadow-sm ring-1 ring-ink/5 sm:gap-3 sm:rounded-full sm:px-4">
            <button className="btn-ghost btn-sm shrink-0 px-2.5 lg:hidden" onClick={() => setDrawer(true)}>
              <Filter size={16} /> Filters {chips.length > 0 && <span className="rounded-full bg-gold px-1.5 text-[10px]">{chips.length}</span>}
            </button>
            <p className="whitespace-nowrap text-xs text-muted sm:text-sm" aria-live="polite"><strong className="text-ink">{results.length}</strong> {results.length === 1 ? "book" : "books"}</p>
            <div className="ml-auto flex min-w-0 items-center gap-2">
              <div className="flex min-w-0 items-center text-sm">
                <span className="mr-2 hidden whitespace-nowrap text-muted sm:inline">Sort by</span>
                <Select
                  variant="pill"
                  align="right"
                  label="Sort by"
                  value={sort}
                  options={sortOptions}
                  onChange={(v) => setSort(v as SortKey)}
                  className="w-[8.5rem] sm:w-44"
                />
              </div>
              <div className="hidden rounded-full bg-page p-0.5 sm:flex" role="group" aria-label="View">
                <button onClick={() => setView("grid")} aria-pressed={view === "grid"} aria-label="Grid view" className={clsx("rounded-full p-1.5", view === "grid" && "bg-white shadow")}><Grid size={16} /></button>
                <button onClick={() => setView("list")} aria-pressed={view === "list"} aria-label="List view" className={clsx("rounded-full p-1.5", view === "list" && "bg-white shadow")}><List size={16} /></button>
              </div>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <button key={c.label} onClick={c.remove} className="chip bg-white ring-1 ring-ink/10 hover:bg-gold" aria-label={`Remove filter ${c.label}`}>
                  {c.label} <Close size={12} />
                </button>
              ))}
              <button onClick={clearAll} className="text-xs font-semibold underline">Clear all</button>
            </div>
          )}

          <div className="mt-6 min-h-[100vh]">
            <h2 className="sr-only">Books</h2>
            {!hydrated ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 xl:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
              </div>
            ) : results.length === 0 ? (
              <EmptyState title="No books match those filters" text="Try removing a filter or widening the price range." />
            ) : (
              <motion.div layout className={view === "grid" ? "grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 xl:grid-cols-4" : "grid gap-4"}>
                <AnimatePresence mode="popLayout">
                  {results.slice(0, shown).map((b) => (
                    <motion.div key={b.id} layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.3 }}>
                      <ProductCard book={b} variant={view} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
            {hydrated && shown < results.length && (
              <div className="mt-10 flex flex-col items-center gap-2">
                <p className="text-sm text-muted">Showing {Math.min(shown, results.length)} of {results.length}</p>
                <div className="h-1 w-48 overflow-hidden rounded-full bg-page"><div className="h-full bg-gold" style={{ width: `${(shown / results.length) * 100}%` }} /></div>
                <button onClick={() => setShown((n) => n + PAGE)} className="btn-outline mt-2 px-8">Load more books</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Overlay open={drawer} onClose={() => setDrawer(false)} variant="left" label="Filters">
        <div className="p-6">
          <h2 className="text-2xl font-bold">Filters</h2>
          {filtersUI}
          <div className="sticky bottom-0 -mx-6 mt-4 flex gap-3 bg-cream px-6 py-4">
            <button onClick={clearAll} className="btn-outline flex-1">Clear all</button>
            <button onClick={() => setDrawer(false)} className="btn-gold flex-1">Show {results.length}</button>
          </div>
        </div>
      </Overlay>
    </div>
  );
}
