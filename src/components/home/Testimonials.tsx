"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Stars } from "../ui";
import { ChevronLeft, ChevronRight } from "../Icons";

/** A real, published customer review. The home page passes these in; with none the section isn't shown. */
export type Testimonial = { id: string; name: string; text: string; rating: number; book: string };

export default function Testimonials({ items: REVIEWS }: { items: Testimonial[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((n) => (n + 1) % REVIEWS.length), 6000);
    return () => clearInterval(t);
  }, [paused, REVIEWS.length]);
  const r = REVIEWS[i];
  const go = (d: number) => setI((n) => (n + d + REVIEWS.length) % REVIEWS.length);

  return (
    <div className="relative mx-auto max-w-3xl text-center" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <span aria-hidden className="font-serif text-8xl leading-none text-gold/50">“</span>
      <div className="relative min-h-[200px] sm:min-h-[170px]" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.figure key={r.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.4 }}>
            <blockquote className="font-serif text-xl leading-relaxed md:text-2xl">{r.text}</blockquote>
            <figcaption className="mt-5 flex flex-col items-center gap-1">
              <Stars rating={r.rating} />
              <span className="font-semibold">{r.name}</span>
              <span className="text-sm text-muted">on {r.book}</span>
            </figcaption>
          </motion.figure>
        </AnimatePresence>
      </div>
      <div className="mt-6 flex items-center justify-center gap-3">
        <button onClick={() => go(-1)} className="icon-btn border border-ink/10 bg-white" aria-label="Previous review"><ChevronLeft /></button>
        <div className="flex">
          {REVIEWS.map((_, k) => (
            <button key={k} onClick={() => setI(k)} aria-label={`Show review ${k + 1}`} aria-current={k === i} className="grid h-8 min-w-[24px] place-items-center">
              <span className={`block h-2 rounded-full transition-all ${k === i ? "w-6 bg-gold" : "w-2 bg-ink/20"}`} />
            </button>
          ))}
        </div>
        <button onClick={() => go(1)} className="icon-btn border border-ink/10 bg-white" aria-label="Next review"><ChevronRight /></button>
      </div>
    </div>
  );
}
