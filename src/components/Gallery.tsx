"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import clsx from "clsx";
import Overlay from "./Overlay";
import { ChevronLeft, ChevronRight, Heart, Instagram } from "./Icons";

// Demo photos from Unsplash (free under the Unsplash License). See CREDITS.md.
// Order matters: the home-page strip shows the first six.
export const GALLERY = [
  { n: 1, caption: "Evening light on the new-arrivals wall", h: 507, likes: 412 },
  { n: 5, caption: "Tea, marigolds and a monsoon read", h: 720, likes: 386 },
  { n: 4, caption: "Staff picks, freshly faced out", h: 1200, likes: 298 },
  { n: 3, caption: "Slow Sunday: coffee and a good chapter", h: 675, likes: 351 },
  { n: 9, caption: "The reading swing in the corner", h: 1200, likes: 527 },
  { n: 12, caption: "Every colour of spine", h: 600, likes: 274 },
  { n: 2, caption: "Browsing hour at the shop", h: 675, likes: 189 },
  { n: 7, caption: "A reader's weekend, wrapped in a blanket", h: 600, likes: 233 },
  { n: 8, caption: "Rainy window, candle, stack of stories", h: 1350, likes: 461 },
  { n: 10, caption: "Book club at the café", h: 600, likes: 207 },
  { n: 11, caption: "Tea and poetry", h: 600, likes: 318 },
  { n: 6, caption: "Pages of old favourites", h: 600, likes: 176 },
].map((g) => ({ ...g, src: `/gallery/gallery-${g.n}.jpg`, w: 900 }));

export default function Gallery({ limit, strip }: { limit?: number; strip?: boolean }) {
  const items = GALLERY.slice(0, limit ?? GALLERY.length);
  const [open, setOpen] = useState<number | null>(null);
  const go = (d: number) => setOpen((i) => (i === null ? null : (i + d + items.length) % items.length));

  useEffect(() => {
    if (open === null) return;
    const k = (e: KeyboardEvent) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  return (
    <>
      <ul className={clsx(strip ? "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" : "columns-2 gap-4 md:columns-3 lg:columns-4 [&>li]:mb-4")}>
        {items.map((g, i) => (
          <li key={g.src} className="break-inside-avoid">
            <button
              onClick={() => setOpen(i)}
              className={clsx("group relative block w-full overflow-hidden bg-page", strip ? "aspect-square rounded-2xl" : "rounded-3xl")}
              aria-label={`Open photo: ${g.caption}`}
            >
              <Image
                src={g.src}
                alt={g.caption}
                width={g.w}
                height={g.h}
                sizes={strip ? "(min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw" : "(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"}
                className={clsx("w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105", strip && "h-full")}
              />
              {strip ? (
                <>
                  {/* always-visible Instagram mark, like a feed embed */}
                  <span aria-hidden className="absolute right-2.5 top-2.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,.5)]">
                    <Instagram size={18} />
                  </span>
                  {/* hover: darken + caption + likes */}
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink/55 p-3 text-center text-cream opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold"><Heart size={16} fill="currentColor" /> {g.likes}</span>
                    <span className="line-clamp-2 text-xs leading-snug text-cream/90">{g.caption}</span>
                  </span>
                </>
              ) : (
                <span className="absolute inset-0 flex items-end bg-gradient-to-t from-ink/60 via-transparent to-transparent p-3 text-left text-xs font-semibold text-cream opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                  {g.caption}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <Overlay open={open !== null} onClose={() => setOpen(null)} label="Photo viewer" className="bg-ink text-cream">
        {open !== null && (
          <figure className="relative p-4 md:p-8">
            <Image src={items[open].src} alt={items[open].caption} width={items[open].w} height={items[open].h} sizes="90vw" className="mx-auto max-h-[70vh] w-auto rounded-2xl" />
            <figcaption className="mt-4 text-center text-lg font-semibold">{items[open].caption} <span className="text-sm font-normal text-cream/60">({open + 1}/{items.length})</span></figcaption>
            <button onClick={() => go(-1)} className="icon-btn absolute left-4 top-1/2 bg-white/90" aria-label="Previous photo"><ChevronLeft /></button>
            <button onClick={() => go(1)} className="icon-btn absolute right-4 top-1/2 bg-white/90" aria-label="Next photo"><ChevronRight /></button>
          </figure>
        )}
      </Overlay>
    </>
  );
}
