"use client";

import { useMemo, useState } from "react";
import type { Book } from "@/lib/types";
import { useShop, useUI, useHydrated, useData } from "@/lib/store";
import { Stars } from "../ui";
import { Star } from "../Icons";

const SAMPLE = [
  { name: "Anitha", text: "Beautifully written. I finished it in one sitting and then started again.", rating: 5 },
  { name: "George", text: "Lovely edition, well bound, and it arrived quickly. Highly recommend.", rating: 4 },
  { name: "Nisha", text: "The characters stayed with me for days. A gentle, moving read.", rating: 5 },
];

export default function Reviews({ book }: { book: Book }) {
  const all = useData((s) => s.reviews);
  const hydrated = useHydrated((s) => s.hydrated);
  const addReview = useData((s) => s.addReview);
  const user = useData((s) => s.user);
  const toast = useUI((s) => s.toast);
  const mine = useMemo(() => (hydrated ? all.filter((r) => r.bookId === book.id) : []), [all, book.id, hydrated]);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return setErr("Please choose a star rating.");
    if (text.trim().length < 10) return setErr("Please write at least 10 characters.");
    if (!(await addReview({ bookId: book.id, name: name.trim() || user?.name || "Reader", rating, text: text.trim() }))) return;
    setErr(""); setRating(0); setText(""); setName("");
    toast("Thanks for your review!");
  };

  const sample = book.reviewCount ? SAMPLE : [];
  const list = [...mine.map((r) => ({ ...r, mine: true })), ...sample.map((s, i) => ({ ...s, id: `s${i}`, mine: false, date: "" }))];

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_1fr]">
      <div>
        {book.reviewCount > 0 && (
          <div className="mb-6 flex items-center gap-4">
            <span className="font-serif text-5xl font-bold">{book.rating.toFixed(1)}</span>
            <div><Stars rating={book.rating} size={18} /><p className="text-sm text-muted">Based on {book.reviewCount + mine.length} reviews</p></div>
          </div>
        )}
        {list.length === 0 ? <p className="text-muted">No reviews yet. Be the first to share your thoughts.</p> : (
          <ul className="space-y-4">
            {list.map((r) => (
              <li key={r.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5">
                <div className="flex items-center justify-between"><strong>{r.name}</strong><Stars rating={r.rating} size={13} /></div>
                <p className="mt-1 text-sm text-ink/80">{r.text}</p>
                {r.mine && <p className="mt-1 text-xs text-muted">Your review · {new Date(r.date).toLocaleDateString()}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <form onSubmit={submit} className="card h-fit p-6" noValidate>
        <h3 className="text-xl font-bold">Write a review</h3>
        <fieldset className="mt-4">
          <legend className="label">Your rating</legend>
          <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={rating === n} className="rounded p-0.5 transition hover:scale-110">
                <Star size={28} filled={(hover || rating) >= n ? 1 : 0} />
              </button>
            ))}
          </div>
        </fieldset>
        <label className="label mt-4" htmlFor="rv-name">Name</label>
        <input id="rv-name" value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder={user?.name ?? "Your name"} />
        <label className="label mt-4" htmlFor="rv-text">Review</label>
        <textarea id="rv-text" value={text} onChange={(e) => setText(e.target.value)} rows={4} className="input" placeholder="What did you love about it?" />
        {err && <p className="mt-2 text-sm text-[#7A2E2E]" role="alert">{err}</p>}
        <button className="btn-gold mt-4 w-full">Submit review</button>
      </form>
    </div>
  );
}
