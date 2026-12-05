"use client";

import Link from "next/link";
import Image from "next/image";
import type { Book } from "@/lib/types";
import { useBook } from "@/lib/store";
import { useCartActions } from "@/lib/hooks";
import { Price } from "./ui";

const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** One compact row in the "Pre-order with payment" list: adds the book to the cart. */
export default function PreorderForm({ book: seed }: { book: Book }) {
  const book = useBook(seed);
  const actions = useCartActions();
  const name = book.titleEn ?? book.title;
  const actionsRow = (
    <>
      <Price book={book} className="text-sm" />
      <button onClick={() => actions.add(book, 1)} className="btn-gold btn-sm whitespace-nowrap" aria-label={`Pre-order ${name} now`}>
        Pre-order now
      </button>
    </>
  );

  return (
    <div className="flex items-center gap-4 py-4">
      <Link href={`/book/${book.slug}`} className="shrink-0" aria-label={name}>
        <Image src={book.cover} alt="" width={96} height={144} className="aspect-[2/3] w-14 rounded-sm object-cover shadow-soft sm:w-16" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/book/${book.slug}`} className="line-clamp-2 font-semibold leading-snug hover:text-gold-dark" lang={book.language === "Malayalam" ? "ml" : undefined}>
          {book.title}
        </Link>
        <p className="truncate text-sm text-muted">{book.author}</p>
        {book.releaseDate && <p className="mt-0.5 text-xs text-gold-dark">Arriving {fmtDate(book.releaseDate)}</p>}
        {/* phones: price and button under the details */}
        <div className="mt-2 flex items-center justify-between gap-3 sm:hidden">{actionsRow}</div>
      </div>
      <div className="hidden shrink-0 items-center gap-4 sm:flex">{actionsRow}</div>
    </div>
  );
}
