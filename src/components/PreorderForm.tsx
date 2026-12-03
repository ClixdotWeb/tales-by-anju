"use client";

import { useState } from "react";
import type { Book } from "@/lib/types";
import { useBook, useUI } from "@/lib/store";
import { useCartActions } from "@/lib/hooks";
import { Price, QtyStepper } from "./ui";

/** Pre-order: add to cart now, or just leave an email to be notified. */
export default function PreorderForm({ book: seed }: { book: Book }) {
  const book = useBook(seed);
  const [qty, setQty] = useState(1);
  const [email, setEmail] = useState("");
  const actions = useCartActions();
  const toast = useUI((s) => s.toast);

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Price book={book} className="text-lg" />
        <QtyStepper value={qty} onChange={setQty} size="sm" />
        <button onClick={() => actions.add(book, qty)} className="btn-gold">Pre-order now</button>
      </div>
      <form
        className="flex max-w-md flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast("Please enter a valid email.", { tone: "error" });
          setEmail("");
          toast(`We'll email you when ${book.titleEn ?? book.title} ships.`);
        }}
      >
        <label className="sr-only" htmlFor={`notify-${book.id}`}>Email for release alert</label>
        <input id={`notify-${book.id}`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email me when it arrives" className="input" />
        <button className="btn-outline shrink-0">Notify me</button>
      </form>
    </div>
  );
}
