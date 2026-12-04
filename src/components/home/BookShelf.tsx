"use client";

import Link from "next/link";
import type { Book } from "@/lib/types";
import { useBook } from "@/lib/store";
import { useCartActions } from "@/lib/hooks";
import BookCover from "../BookCover";
import { Price, Stars } from "../ui";

// Real shelves never hold books of one height: vary each book a little (deterministic, so SSR matches).
const WIDTHS = [80, 86, 76, 84, 78, 82];

function ShelfBook({ seed, i }: { seed: Book; i: number }) {
  const book = useBook(seed);
  const name = book.titleEn ?? book.title;
  return (
    <div className="relative flex snap-start scroll-ml-3 items-end justify-center sm:scroll-ml-6">
      <Link href={`/book/${book.slug}`} aria-label={name} className="relative block" style={{ width: `${WIDTHS[i % WIDTHS.length]}%` }}>
        <BookCover book={book} tilt sizes="(max-width: 1024px) 120px, 160px" />
      </Link>
    </div>
  );
}

function ShelfLabel({ seed }: { seed: Book }) {
  const book = useBook(seed);
  const actions = useCartActions();
  const oos = book.status === "out_of_stock";
  return (
    <div className="flex min-w-0 flex-col items-center px-1 text-center">
      <Link
        href={`/book/${book.slug}`}
        title={book.titleEn ? `${book.title} (${book.titleEn})` : book.title}
        lang={book.language === "Malayalam" ? "ml" : undefined}
        className="block h-6 w-full truncate text-[15px] font-semibold leading-6 text-ink hover:text-gold-dark"
      >
        {book.title}
      </Link>
      <span className="w-full truncate text-xs text-muted">{book.author}</span>
      <Stars rating={book.rating} size={12} className="mt-1.5" />
      <Price book={book} className="mt-2 justify-center text-sm" />
      <button onClick={() => actions.add(book)} disabled={oos} className="btn-outline btn-sm mt-3">
        {oos ? "Sold out" : book.status === "preorder" ? "Pre-order" : "Buy Now"}
      </button>
    </div>
  );
}

/** A realistic wooden shelf: recessed back wall, books standing on one continuous plank, labels below. */
export default function BookShelf({ books }: { books: Book[] }) {
  const cols = { gridTemplateColumns: `repeat(${books.length}, minmax(0, 1fr))` };
  return (
    // Below lg the shelf scrolls sideways. The track runs edge to edge of the white card (its padding is
    // p-4 / sm:p-6 / md:p-10), with the same space at both ends, and snaps to each book.
    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 overflow-x-auto pb-2 sm:-mx-6 sm:scroll-px-6 md:-mx-10 md:scroll-px-10 lg:mx-0 lg:block lg:snap-none lg:overflow-visible">
      <div className="w-4 shrink-0 sm:w-6 md:w-10 lg:hidden" aria-hidden />
      <div className="min-w-[680px] flex-1 lg:min-w-0">
        {/* back wall of the shelf niche */}
        <div className="relative rounded-t-2xl bg-gradient-to-b from-[#E6D5BF] via-[#EFE2D0] to-[#F4EADC] px-3 pt-10 shadow-[inset_0_22px_26px_-18px_rgba(43,27,20,.45),inset_14px_0_20px_-18px_rgba(43,27,20,.35),inset_-14px_0_20px_-18px_rgba(43,27,20,.35)] sm:px-6">
          <div className="relative z-10 grid items-end gap-x-3 sm:gap-x-5" style={cols}>
            {books.map((b, i) => <ShelfBook key={b.id} seed={b} i={i} />)}
          </div>
        </div>

        {/* the wooden plank: real-looking grain (SVG noise stretched along the board), lit top, rounded front edge */}
        <div aria-hidden className="relative lg:-mx-4">
          <svg className="block h-[46px] w-full" preserveAspectRatio="none" viewBox="0 0 1200 46">
            <defs>
              {/* long, wavy grain: low x-frequency, high y-frequency noise mapped to wood tones */}
              <filter id="shelf-grain" x="0" y="0" width="100%" height="100%">
                <feTurbulence type="fractalNoise" baseFrequency="0.0035 0.42" numOctaves="4" seed="7" result="n" />
                <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.62  0 0 0 0 0.41  0 0 0 0 0.22  0 0 0 -2.1 1.55" result="dark" />
                <feComposite in="dark" in2="SourceGraphic" operator="in" />
              </filter>
              <filter id="shelf-pores" x="0" y="0" width="100%" height="100%">
                <feTurbulence type="fractalNoise" baseFrequency="0.9 0.06" numOctaves="2" seed="3" />
                <feColorMatrix type="matrix" values="0 0 0 0 0.25  0 0 0 0 0.14  0 0 0 0 0.06  0 0 0 -1.2 0.75" />
              </filter>
              <linearGradient id="shelf-top" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#E4C29A" />
                <stop offset="1" stopColor="#C99A68" />
              </linearGradient>
              <linearGradient id="shelf-front" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#B07B45" />
                <stop offset=".18" stopColor="#A06A36" />
                <stop offset=".75" stopColor="#8A5A2C" />
                <stop offset="1" stopColor="#6F4622" />
              </linearGradient>
              <linearGradient id="shelf-light" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#000" stopOpacity=".18" />
                <stop offset=".3" stopColor="#fff" stopOpacity=".07" />
                <stop offset=".7" stopColor="#fff" stopOpacity=".04" />
                <stop offset="1" stopColor="#000" stopOpacity=".2" />
              </linearGradient>
            </defs>
            {/* top surface (seen slightly from above) */}
            <rect x="0" y="0" width="1200" height="13" fill="url(#shelf-top)" />
            <rect x="0" y="0" width="1200" height="13" fill="#000" filter="url(#shelf-grain)" opacity=".35" />
            {/* front face */}
            <rect x="0" y="13" width="1200" height="33" fill="url(#shelf-front)" />
            <rect x="0" y="13" width="1200" height="33" fill="#000" filter="url(#shelf-grain)" opacity=".55" />
            <rect x="0" y="13" width="1200" height="33" filter="url(#shelf-pores)" opacity=".35" />
            {/* rounded arris: bright highlight where top meets front, soft shade under it */}
            <rect x="0" y="12" width="1200" height="1.6" fill="#F3D9B5" opacity=".85" />
            <rect x="0" y="13.6" width="1200" height="3" fill="#000" opacity=".12" />
            <rect x="0" y="44.5" width="1200" height="1.5" fill="#3E250F" opacity=".6" />
            {/* side lighting falloff */}
            <rect x="0" y="0" width="1200" height="46" fill="url(#shelf-light)" />
          </svg>
          {/* contact shadow of books on the top surface + drop shadow on the wall below */}
          <span className="pointer-events-none absolute inset-x-6 top-0 h-[5px] bg-gradient-to-b from-[#2B1B14]/25 to-transparent" />
          <span className="pointer-events-none absolute inset-x-3 -bottom-6 h-6 rounded-[50%] bg-[#2B1B14]/30 blur-[10px]" />
        </div>

        {/* labels */}
        <div className="mt-6 grid gap-x-3 sm:gap-x-5" style={cols}>
          {books.map((b) => <ShelfLabel key={b.id} seed={b} />)}
        </div>
      </div>
      <div className="w-4 shrink-0 sm:w-6 md:w-10 lg:hidden" aria-hidden />
    </div>
  );
}
