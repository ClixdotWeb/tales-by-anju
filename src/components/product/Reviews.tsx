"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Book } from "@/lib/types";
import { useShop, useUI, useHydrated, useData } from "@/lib/store";
import { Stars } from "../ui";
import { Star } from "../Icons";
import { MAX_REVIEW_PHOTOS } from "@/lib/shop";
import { shrinkPhoto } from "@/lib/photos";
import Captcha, { captchaOn } from "../Captcha";

export default function Reviews({ book }: { book: Book }) {
  const all = useData((s) => s.reviews);
  const hydrated = useHydrated((s) => s.hydrated);
  const addReview = useData((s) => s.addReview);
  const user = useData((s) => s.user);
  const toast = useUI((s) => s.toast);
  // Only real, published reviews: the server sends nothing else.
  const list = useMemo(() => all.filter((r) => r.bookId === book.id), [all, book.id]);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [captcha, setCaptcha] = useState("");
  const [tries, setTries] = useState(0);
  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    try {
      const next = [...photos];
      for (const f of Array.from(files).slice(0, MAX_REVIEW_PHOTOS - photos.length)) next.push(await shrinkPhoto(f));
      setPhotos(next);
    } catch (e) { setErr((e as Error).message); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return setErr("Please choose a star rating.");
    if (text.trim().length < 10) return setErr("Please write at least 10 characters.");
    if (captchaOn && !captcha) return setErr("Please wait for the security check to finish.");
    const saved = await addReview({ bookId: book.id, name: name.trim() || user?.name || "Reader", rating, text: text.trim(), photos, captcha });
    setTries((n) => n + 1);
    if (!saved) return;
    setErr(""); setRating(0); setText(""); setName(""); setPhotos([]);
    toast("Thanks for your review! It will appear here once we've checked it.");
  };


  return (
    <div className="grid gap-10 md:grid-cols-[1fr_1fr]">
      <div>
        {book.reviewCount > 0 && (
          <div className="mb-6 flex items-center gap-4">
            <span className="font-serif text-5xl font-bold">{book.rating.toFixed(1)}</span>
            <div><Stars rating={book.rating} size={18} /><p className="text-sm text-muted">Based on {book.reviewCount} review{book.reviewCount === 1 ? "" : "s"}</p></div>
          </div>
        )}
        {list.length === 0 ? <p className="text-muted">No reviews yet. Be the first to share your thoughts.</p> : (
          <ul className="space-y-4">
            {list.map((r) => (
              <li key={r.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5">
                <div className="flex items-center justify-between"><strong>{r.name}</strong><Stars rating={r.rating} size={13} /></div>
                {r.verified && <p className="mt-0.5 text-xs font-semibold text-[#2F6B3A]">✓ Verified purchase</p>}
                {!!r.photos?.length && (
                  <div className="mt-2 flex gap-2">
                    {r.photos.map((p, i) => (
                      <a key={p} href={p} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p} alt={`Photo ${i + 1} from ${r.name}`} className="h-16 w-16 rounded-lg object-cover" loading="lazy" />
                      </a>
                    ))}
                  </div>
                )}
                <p className="mt-1 text-sm text-ink/80">{r.text}</p>
                {r.reply && <p className="mt-2 rounded-xl bg-page px-3 py-2 text-sm"><strong>Reply from Tales by Anju:</strong> {r.reply.text}</p>}
                {hydrated && <p className="mt-1 text-xs text-muted">{new Date(r.date).toLocaleDateString()}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {!user ? (
        <div className="card h-fit p-6">
          <h3 className="text-xl font-bold">Write a review</h3>
          <p className="mt-2 text-sm text-muted">Reviews come from customers who bought this book from us. <Link href={`/login?next=/book/${book.slug}`} className="font-semibold underline">Log in</Link> to write one.</p>
        </div>
      ) : (
      <form onSubmit={submit} className="card h-fit p-6" noValidate>
        <h3 className="text-xl font-bold">Write a review</h3>
        <p className="mt-1 text-xs text-muted">Open to customers who have received this book. Reviews appear after a quick check.</p>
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
        <label className="label mt-4" htmlFor="rv-photos">Photos (optional, up to {MAX_REVIEW_PHOTOS})</label>
        <input id="rv-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={photos.length >= MAX_REVIEW_PHOTOS} onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} className="text-sm" />
        {photos.length > 0 && (
          <div className="mt-2 flex gap-2">
            {photos.map((p, i) => (
              <span key={i} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p} alt={`Photo ${i + 1}`} className="h-14 w-14 rounded-lg object-cover" />
                <button type="button" onClick={() => setPhotos(photos.filter((_, k) => k !== i))} className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] text-cream" aria-label={`Remove photo ${i + 1}`}>×</button>
              </span>
            ))}
          </div>
        )}
        {err && <p className="mt-2 text-sm text-[#7A2E2E]" role="alert">{err}</p>}
        <Captcha action="review" onToken={setCaptcha} resetKey={tries} />
        <button className="btn-gold mt-4 w-full">Submit review</button>
      </form>
      )}
    </div>
  );
}
