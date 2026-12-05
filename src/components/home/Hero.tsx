"use client";

import { useRouter } from "next/navigation";
import { DEFAULT_CONTENT, useHydrated, useShop, useData } from "@/lib/store";
import { useState, type PointerEvent } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import Image from "next/image";

const ease = [0.22, 1, 0.36, 1] as const;

export default function Hero() {
  const hydrated = useHydrated((s) => s.hydrated);
  const content = useData((s) => s.content);
  const heroTitle = hydrated && content.heroTitle ? content.heroTitle : DEFAULT_CONTENT.heroTitle;
  const heroSubtitle = hydrated && content.heroSubtitle ? content.heroSubtitle : DEFAULT_CONTENT.heroSubtitle;
  const [q, setQ] = useState("");
  const router = useRouter();

  // gentle pointer parallax for the background photo
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 80, damping: 18 });
  const my = useSpring(rawY, { stiffness: 80, damping: 18 });
  const bgX = useTransform(mx, (v) => v * -0.35);
  const bgY = useTransform(my, (v) => v * -0.35);
  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    rawX.set(((e.clientX - r.left) / r.width - 0.5) * 30);
    rawY.set(((e.clientY - r.top) / r.height - 0.5) * 30);
  };
  const onLeave = () => { rawX.set(0); rawY.set(0); };


  return (
    // -mt pulls the hero up under the (transparent) 72px sticky header; the wrapper's pt gives it back,
    // so the photo starts at the top of the header and the two read as one surface.
    <section aria-labelledby="hero-h" className="relative -mt-[72px] overflow-hidden bg-[#EFEBE5]">
      {/* Desktop: the photo fills the hero; books sit on the right, copy on the open wall to the left.
          Anchored right-bottom so the stack and table are never cropped. */}
      <div onPointerMove={onMove} onPointerLeave={onLeave} className="relative pt-[72px]">
        <motion.div aria-hidden style={{ x: bgX, y: bgY }} className="absolute -inset-4 hidden lg:block">
          <Image src="/hero-books.png" alt="" fill priority sizes="100vw" className="object-cover object-[right_bottom]" />
        </motion.div>
        <div aria-hidden className="absolute inset-0 hidden bg-gradient-to-r from-[#F4F1EC]/90 via-[#F4F1EC]/40 to-transparent lg:block" />

      <div className="container relative grid items-center gap-8 pb-10 pt-12 md:pt-16 lg:min-h-[620px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:py-16">
        {/* ---------- copy ---------- */}
        <div className="relative z-10 max-w-xl">
          <motion.h1
            id="hero-h"
            initial={{ y: 18 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.7, ease }}
            className="font-sans text-[2.4rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-5xl xl:text-[3.5rem]"
          >
            {heroTitle}
          </motion.h1>
          <motion.p initial={{ y: 18 }} animate={{ y: 0 }} transition={{ duration: 0.7, ease, delay: 0.08 }} className="mt-5 text-sm text-muted sm:text-[15px]">
            {heroSubtitle}
          </motion.p>

          <motion.form
            initial={{ y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.7, ease, delay: 0.16 }}
            role="search"
            onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`); }}
            className="mt-9 flex w-full max-w-md items-center rounded-full bg-white p-1.5 pl-5 shadow-[0_18px_40px_-18px_rgba(43,27,20,.35)] ring-1 sm:pl-6 ring-ink/5 focus-within:ring-2 focus-within:ring-gold/50"
          >
            <label htmlFor="hero-search" className="sr-only">Search books</label>
            <input
              id="hero-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search books or authors"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none"
            />
            <button className="ml-2 shrink-0 rounded-full bg-gold px-4 py-2.5 sm:px-7 sm:py-3 text-sm font-semibold text-ink transition hover:bg-gold-dark hover:text-white">
              Search
            </button>
          </motion.form>
        </div>

        {/* Mobile/tablet: the photo as its own block under the copy, cropped to the stack */}
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-soft sm:aspect-[16/9] lg:hidden">
          <Image src="/hero-books.png" alt="A stack of colourful hardback books on a sunlit table" fill sizes="(min-width: 640px) 90vw, 100vw" className="origin-[96%_74%] scale-[1.4] object-cover object-[88%_80%] sm:scale-[1.2]" />
        </div>

        {/* Desktop: keeps the right column open so the books in the photo show */}
        <div aria-hidden className="relative hidden h-full min-h-[480px] lg:block" />
      </div>
      </div>
    </section>
  );
}
