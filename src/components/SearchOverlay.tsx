"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useCatalog, useCategories, useUI } from "@/lib/store";
import { authorsOf, search } from "@/lib/books";
import { usePrice } from "@/lib/hooks";
import Overlay from "./Overlay";
import { Search as SearchIcon } from "./Icons";

const POPULAR = ["Basheer", "Kerala history", "Benyamin", "Poetry", "Malgudi Days"];

export default function SearchOverlay() {
  const open = useUI((s) => s.searchOpen);
  const setOpen = useUI((s) => s.setSearchOpen);
  const categories = useCategories();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const router = useRouter();
  const price = usePrice();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 150);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => { if (!open) setQ(""); }, [open]);

  const catalog = useCatalog();
  const authors = useMemo(() => authorsOf(catalog), [catalog]);
  const results = useMemo(() => search(catalog, categories, debounced, 6), [catalog, categories, debounced]);
  const t = debounced.trim().toLowerCase();
  const matchedAuthors = t ? authors.filter((a) => a.name.toLowerCase().includes(t)).slice(0, 4) : [];
  const matchedCats = t ? categories.filter((c) => c.name.toLowerCase().includes(t) || c.nameMl.includes(debounced.trim())).slice(0, 4) : [];

  const close = () => setOpen(false);
  const submit = (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (!q.trim()) return;
    close();
    router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <Overlay open={open} onClose={close} variant="full" label="Search books">
      <div className="container max-w-4xl pb-8 pt-16 md:py-14">
        <form onSubmit={submit} role="search" className="relative">
          <label htmlFor="site-search" className="sr-only">Search titles, authors or topics</label>
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted sm:left-5 sm:h-6 sm:w-6" />
          <input
            id="site-search"
            data-autofocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Title, author or topic"
            autoComplete="off"
            className="w-full rounded-full border border-ink/10 bg-white py-3.5 pl-11 pr-[6.5rem] font-serif text-base shadow-soft sm:py-5 sm:pl-14 sm:pr-32 sm:text-xl focus:border-gold focus:outline-none focus:ring-4 focus:ring-gold/20 md:text-2xl"
          />
          <button className="btn-gold absolute right-1.5 top-1/2 -translate-y-1/2 px-4 py-2 sm:right-2 sm:px-5 sm:py-2.5">Search</button>
        </form>

        <div className="mt-8 min-h-[200px]" aria-live="polite">
          {!t && (
            <div>
              <p className="eyebrow">Popular searches</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {POPULAR.map((p) => (
                  <button key={p} onClick={() => setQ(p.split(" ")[0])} className="chip transition hover:bg-gold">{p}</button>
                ))}
              </div>
            </div>
          )}
          {t && results.length === 0 && matchedAuthors.length === 0 && matchedCats.length === 0 && (
            <p className="text-muted">No matches for “{debounced}”. Try an author name or a category like “Poetry”.</p>
          )}
          {(matchedAuthors.length > 0 || matchedCats.length > 0) && (
            <div className="mb-6 flex flex-wrap gap-2">
              {matchedAuthors.map((a) => (
                <Link key={a.slug} href={`/shop?author=${a.slug}`} onClick={close} className="chip hover:bg-gold">Author: {a.name}</Link>
              ))}
              {matchedCats.map((c) => (
                <Link key={c.slug} href={`/category/${c.slug}`} onClick={close} className="chip hover:bg-gold">Category: {c.name}</Link>
              ))}
            </div>
          )}
          {results.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-2">
              {results.map((b) => (
                <li key={b.id}>
                  <Link href={`/book/${b.slug}`} onClick={close} className="flex items-center gap-4 rounded-2xl bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-soft">
                    <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded shadow-book">
                      <Image src={b.cover} alt="" fill sizes="44px" className="object-cover" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-serif font-semibold" lang={b.language === "Malayalam" ? "ml" : undefined}>{b.title}</span>
                      <span className="block truncate text-xs text-muted">{b.titleEn ? `${b.titleEn} · ` : ""}{b.author}</span>
                    </span>
                    <span className="text-sm font-semibold">{price(b.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {results.length > 0 && (
            <button onClick={submit} className="mt-6 text-sm font-semibold underline underline-offset-4 hover:text-gold-dark">
              See all results for “{debounced}” →
            </button>
          )}
        </div>
      </div>
    </Overlay>
  );
}
