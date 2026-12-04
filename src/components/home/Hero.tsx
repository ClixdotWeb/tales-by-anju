"use client";

import { useRouter } from "next/navigation";
import { DEFAULT_CONTENT, useHydrated, useShop } from "@/lib/store";
import { useState, type PointerEvent, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "framer-motion";
import Image from "next/image";

const ease = [0.22, 1, 0.36, 1] as const;

/* ---------- floating icon tiles ---------- */
const TILE = {
  green: { bg: "from-[#AED69C] to-[#8DC27A]", ring: "ring-[#CFE6C4]", glow: "shadow-[0_14px_30px_-8px_rgba(126,184,104,.65)]" },
  lavender: { bg: "from-[#B7B5DD] to-[#9895C6]", ring: "ring-[#D9D8EE]", glow: "shadow-[0_14px_30px_-8px_rgba(140,136,196,.65)]" },
  peach: { bg: "from-[#FBBF8E] to-[#F59E62]", ring: "ring-[#FCD9BE]", glow: "shadow-[0_14px_30px_-8px_rgba(240,150,90,.65)]" },
};

function Tile({ tone, className, children, mx, my, depth, delay }: {
  tone: keyof typeof TILE; className: string; children: ReactNode;
  mx: MotionValue<number>; my: MotionValue<number>; depth: number; delay: number;
}) {
  const x = useTransform(mx, (v) => v * depth);
  const y = useTransform(my, (v) => v * depth);
  const t = TILE[tone];
  return (
    <motion.div style={{ x, y }} className={`absolute z-20 ${className}`} aria-hidden>
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.6, ease, delay }}
        className={`animate-float grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br text-white ring-[5px] sm:h-14 sm:w-14 ${t.bg} ${t.ring} ${t.glow}`}
        style={{ animationDelay: `${delay * 2}s` }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

const iconProps = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const IdeaIcon = () => (
  <svg {...iconProps}><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" /><path d="M12 7v3m-2 0h4M10.5 13c.5-1 1-1.5 1.5-3 .5 1.5 1 2 1.5 3" /></svg>
);
const AwardIcon = () => (
  <svg {...iconProps}><circle cx="12" cy="9" r="6" /><path d="m12 6.2.9 1.8 2 .3-1.5 1.4.4 2L12 10.8l-1.8.9.4-2-1.5-1.4 2-.3Z" /><path d="M8.5 14 7 21l5-2.5 5 2.5-1.5-7" /></svg>
);
const TargetIcon = () => (
  <svg {...iconProps}><circle cx="11" cy="13" r="8" /><circle cx="11" cy="13" r="4.5" /><circle cx="11" cy="13" r="1.2" /><path d="m11 13 8-8M16 5h3v3" /></svg>
);

export default function Hero() {
  const hydrated = useHydrated((s) => s.hydrated);
  const content = useShop((s) => s.content);
  const heroTitle = hydrated && content.heroTitle ? content.heroTitle : DEFAULT_CONTENT.heroTitle;
  const heroSubtitle = hydrated && content.heroSubtitle ? content.heroSubtitle : DEFAULT_CONTENT.heroSubtitle;
  const [q, setQ] = useState("");
  const router = useRouter();

  // gentle pointer parallax for the background photo and tiles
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

        {/* Desktop: floating tiles around the books in the photo */}
        <div aria-hidden className="relative hidden h-full min-h-[480px] lg:block">
          <Tile tone="green" className="left-[6%] top-[14%]" mx={mx} my={my} depth={1.2} delay={0.3}><IdeaIcon /></Tile>
          <Tile tone="lavender" className="left-[20%] top-[-3%]" mx={mx} my={my} depth={-0.9} delay={0.45}><AwardIcon /></Tile>
          <Tile tone="peach" className="bottom-[2%] left-[2%]" mx={mx} my={my} depth={1.6} delay={0.6}><TargetIcon /></Tile>
        </div>
      </div>
      </div>
    </section>
  );
}
