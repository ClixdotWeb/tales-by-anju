"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useUI, useBook } from "@/lib/store";
import { useCartActions } from "@/lib/hooks";
import { getCategory } from "@/lib/books";
import Overlay from "./Overlay";
import BookCover from "./BookCover";
import { Badges, BookTitle, Price, QtyStepper, Stars } from "./ui";
import { Heart, Compare } from "./Icons";
import type { Book } from "@/lib/types";

function Body({ seed, onClose }: { seed: Book; onClose: () => void }) {
  const book = useBook(seed);
  const [qty, setQty] = useState(1);
  const actions = useCartActions();
  useEffect(() => setQty(1), [book.id]);
  const oos = book.status === "out_of_stock";
  return (
    <div className="grid gap-8 p-6 md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] md:p-10">
      <div className="relative mx-auto w-full max-w-[280px] rounded-3xl bg-page p-8">
        <Badges book={book} className="absolute left-3 top-3 z-10" />
        <BookCover book={book} tilt sizes="300px" />
      </div>
      <div>
        <p className="eyebrow">{getCategory(book.category)?.name} · {book.language}</p>
        <h2 className="mt-2 text-3xl font-bold leading-tight"><BookTitle book={book} /></h2>
        <p className="mt-1 text-muted">by {book.author}</p>
        <Stars rating={book.rating} count={book.reviewCount} className="mt-2" />
        <Price book={book} large className="mt-4" />
        <p className="mt-4 text-sm leading-relaxed text-ink/80">{book.description}</p>
        {book.descriptionMl && <p lang="ml" className="mt-2 text-sm text-ink/80">{book.descriptionMl}</p>}
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">Format</dt><dd>{book.format}</dd>
          <dt className="text-muted">Pages</dt><dd>{book.pages}</dd>
          <dt className="text-muted">Availability</dt>
          <dd className={oos ? "text-[#7A2E2E]" : "text-[#2F6B3A]"}>
            {oos ? "Out of stock" : book.status === "preorder" ? `Pre-order · ships ${new Date(book.releaseDate!).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : "In stock"}
          </dd>
        </dl>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <QtyStepper value={qty} onChange={setQty} />
          <button data-autofocus className="btn-gold" disabled={oos} onClick={() => { actions.add(book, qty); onClose(); }}>
            {oos ? "Sold out" : book.status === "preorder" ? "Pre-order now" : "Add to cart"}
          </button>
          <button className="icon-btn border border-ink/10" onClick={() => actions.wishlist(book)} aria-label="Add to wishlist"><Heart /></button>
          <button className="icon-btn border border-ink/10" onClick={() => actions.compare(book)} aria-label="Add to compare"><Compare /></button>
        </div>
        <Link href={`/book/${book.slug}`} onClick={onClose} className="mt-6 inline-block text-sm font-semibold underline underline-offset-4 hover:text-gold-dark">
          View full details →
        </Link>
      </div>
    </div>
  );
}

export default function QuickView() {
  const book = useUI((s) => s.quickView);
  const setQuickView = useUI((s) => s.setQuickView);
  const close = () => setQuickView(null);
  return (
    <Overlay open={!!book} onClose={close} label={book ? `Quick view: ${book.titleEn ?? book.title}` : "Quick view"}>
      {book && <Body seed={book} onClose={close} />}
    </Overlay>
  );
}
