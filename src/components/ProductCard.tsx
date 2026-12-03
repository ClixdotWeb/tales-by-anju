"use client";

import Link from "next/link";
import clsx from "clsx";
import { useState } from "react";
import type { Book } from "@/lib/types";
import { useBook, useShop, useUI, useHydrated } from "@/lib/store";
import { useCartActions } from "@/lib/hooks";
import BookCover from "./BookCover";
import { Badges, BookTitle, Price, QtyStepper, Stars } from "./ui";
import { Compare, Eye, Heart } from "./Icons";

type Variant = "grid" | "list" | "shelf";

export default function ProductCard({ book: seed, variant = "grid", priority }: { book: Book; variant?: Variant; priority?: boolean }) {
  const book = useBook(seed);
  const [qty, setQty] = useState(1);
  const actions = useCartActions();
  const hydrated = useHydrated((s) => s.hydrated);
  const inWishlist = useShop((s) => s.wishlist.includes(book.id)) && hydrated;
  const inCompare = useShop((s) => s.compare.includes(book.id)) && hydrated;
  const setQuickView = useUI((s) => s.setQuickView);
  const href = `/book/${book.slug}`;
  const oos = book.status === "out_of_stock";
  const label = book.titleEn ?? book.title;

  const HoverActions = (
    <div className="absolute right-2 top-2 z-10 flex flex-col gap-2 opacity-100 transition-all duration-300 md:translate-x-2 md:opacity-0 md:group-hover:translate-x-0 md:group-hover:opacity-100 md:group-focus-within:translate-x-0 md:group-focus-within:opacity-100">
      <button onClick={() => actions.wishlist(book)} className={clsx("icon-btn h-8 w-8 bg-white shadow-soft md:h-9 md:w-9 hover:bg-gold", inWishlist && "text-[#B23A3A]")} aria-label={inWishlist ? `Remove ${label} from wishlist` : `Add ${label} to wishlist`} aria-pressed={inWishlist}>
        <Heart size={16} fill={inWishlist ? "currentColor" : "none"} />
      </button>
      <button onClick={() => setQuickView(book)} className="icon-btn hidden h-9 w-9 bg-white shadow-soft hover:bg-gold md:inline-flex" aria-label={`Quick view ${label}`}>
        <Eye size={16} />
      </button>
      <button onClick={() => actions.compare(book)} className={clsx("icon-btn hidden h-9 w-9 bg-white shadow-soft hover:bg-gold md:inline-flex", inCompare && "bg-gold")} aria-label={inCompare ? `Remove ${label} from compare` : `Add ${label} to compare`} aria-pressed={inCompare}>
        <Compare size={16} />
      </button>
    </div>
  );

  const addLabel = oos ? "Sold out" : book.status === "preorder" ? "Pre-order" : "Add to cart";

  if (variant === "shelf") {
    return (
      <article className="group flex h-full flex-col items-center text-center">
        <div className="shelf relative w-full px-4 pb-1">
          <Link href={href} aria-label={label} className="block">
            <BookCover book={book} tilt className="mx-auto w-[78%]" priority={priority} />
          </Link>
        </div>
        <div className="mt-7 flex flex-1 flex-col items-center">
          <h3 className="line-clamp-2 font-serif text-base font-semibold leading-snug">
            <Link href={href} className="hover:text-gold-dark"><BookTitle book={book} /></Link>
          </h3>
          <Link href={`/shop?author=${book.authorSlug}`} className="block truncate py-1 text-xs text-muted hover:text-ink">{book.author}</Link>
          <Stars rating={book.rating} className="mt-1.5" size={13} />
          <div className="mt-auto flex items-center gap-3 pt-3">
            <Price book={book} className="text-sm" />
          </div>
          <button onClick={() => actions.add(book)} disabled={oos} className="btn-outline btn-sm mt-3">
            {oos ? "Sold out" : book.status === "preorder" ? "Pre-order" : "Buy Now"}
          </button>
        </div>
      </article>
    );
  }

  if (variant === "list") {
    return (
      <article className="group card relative flex gap-5 p-4 transition-all duration-300 hover:-translate-y-1 sm:p-5">
        <div className="relative w-28 shrink-0 sm:w-36">
          <Badges book={book} className="absolute -left-1 top-2 z-10" />
          <Link href={href} aria-label={label}><BookCover book={book} swap /></Link>
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="font-serif text-lg font-semibold leading-snug sm:text-xl">
            <Link href={href} className="hover:text-gold-dark"><BookTitle book={book} /></Link>
          </h3>
          <Link href={`/shop?author=${book.authorSlug}`} className="text-sm text-muted hover:text-ink">by {book.author}</Link>
          <Stars rating={book.rating} count={book.reviewCount} className="mt-1" />
          <p className="mt-2 line-clamp-2 text-sm text-ink/75" lang={book.descriptionMl ? "ml" : undefined}>{book.descriptionMl ?? book.description}</p>
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
            <Price book={book} />
            <QtyStepper value={qty} onChange={setQty} size="sm" />
            <button onClick={() => actions.add(book, qty)} disabled={oos} className="btn-outline btn-sm">{addLabel}</button>
            <button onClick={() => actions.wishlist(book)} className="icon-btn h-8 w-8" aria-label={`Wishlist ${label}`}><Heart size={16} fill={inWishlist ? "currentColor" : "none"} /></button>
            <button onClick={() => setQuickView(book)} className="icon-btn h-8 w-8" aria-label={`Quick view ${label}`}><Eye size={16} /></button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group card relative flex h-full flex-col p-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-soft sm:p-4">
      <div className="relative rounded-2xl bg-page/70 px-5 pb-4 pt-5 sm:px-7">
        <Badges book={book} className="absolute left-2 top-2 z-10" />
        {HoverActions}
        {/* fixed-height cover area so every card in a row lines up, whatever the cover's shape */}
        <Link href={href} aria-label={label} className="flex aspect-[4/5] items-end justify-center">
          <BookCover book={book} swap tilt priority={priority} fitHeight />
        </Link>
      </div>
      <div className="flex flex-1 flex-col px-1 pt-3">
        <Stars rating={book.rating} count={book.reviewCount || undefined} size={13} />
        <h3 className="mt-1 truncate font-serif text-[15px] font-semibold leading-snug sm:text-base">
          <Link
            href={href}
            title={book.titleEn ? `${book.title} (${book.titleEn})` : book.title}
            lang={book.language === "Malayalam" ? "ml" : book.language === "Hindi" ? "hi" : undefined}
            className="hover:text-gold-dark"
          >
            {book.title}
          </Link>
        </h3>
        <Link href={`/shop?author=${book.authorSlug}`} className="block truncate py-1 text-xs text-muted hover:text-ink">{book.author}</Link>
        <div className="mt-auto pt-3">
          <Price book={book} />
          <div className="mt-3 flex flex-col items-stretch gap-2 min-[420px]:flex-row min-[420px]:items-center md:flex-col md:items-stretch xl:flex-row xl:items-center">
            <div className="flex justify-center"><QtyStepper value={qty} onChange={setQty} size="sm" label={`Quantity for ${label}`} /></div>
            <button onClick={() => actions.add(book, qty)} disabled={oos} className="btn-outline btn-sm flex-1 whitespace-nowrap py-2">
              {addLabel}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="card p-4" aria-hidden>
      <div className="skeleton aspect-[3/4] w-full rounded-2xl" />
      <div className="skeleton mt-4 h-4 w-3/4" />
      <div className="skeleton mt-2 h-3 w-1/2" />
      <div className="skeleton mt-4 h-8 w-full rounded-full" />
    </div>
  );
}
