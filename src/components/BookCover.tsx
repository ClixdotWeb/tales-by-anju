"use client";

import Image from "next/image";
import clsx from "clsx";
import { useRef, type PointerEvent } from "react";
import type { Book } from "@/lib/types";

type Props = {
  book: Pick<Book, "cover" | "backCover" | "title" | "titleEn" | "author" | "coverRatio">;
  className?: string;
  sizes?: string;
  priority?: boolean;
  swap?: boolean; // show back cover on hover
  tilt?: boolean; // follow pointer
  fitHeight?: boolean; // fill the parent's height instead of its width (for equal-height grids)
};

/** A 3D-style book: front cover, spine shading and page edges. */
export default function BookCover({ book, className, sizes = "(max-width: 640px) 45vw, 220px", priority, swap, tilt, fitHeight }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // Match the real cover's shape (clamped so very wide or tall scans still look like books) instead of cropping it.
  const ratio = Math.min(1.75, Math.max(1.3, book.coverRatio ?? 1.5));

  const onMove = (e: PointerEvent) => {
    if (!tilt || !ref.current || e.pointerType !== "mouse") return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty("--ry", `${-14 + x * 16}deg`);
    ref.current.style.setProperty("--rx", `${-y * 10}deg`);
  };
  const onLeave = () => {
    ref.current?.style.removeProperty("--ry");
    ref.current?.style.removeProperty("--rx");
  };

  return (
    <div className={clsx("group/cover relative [perspective:1200px]", fitHeight && "h-full", className)} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div
        ref={ref}
        style={{ aspectRatio: `1 / ${ratio}` }}
        className={clsx(
          "relative transition-transform duration-500 ease-out [transform-style:preserve-3d]",
          "[transform:rotateY(var(--ry,0deg))_rotateX(var(--rx,0deg))] group-hover/cover:[transform:rotateY(var(--ry,-14deg))_rotateX(var(--rx,0deg))_translateY(-4px)]",
          fitHeight ? "mx-auto h-full max-w-full" : "w-full"
        )}
      >
        {/* page edges */}
        <div
          aria-hidden
          className="absolute inset-y-[1.5%] right-[-7px] w-[10px] rounded-r-sm [transform:translateZ(-6px)]"
          style={{ background: "repeating-linear-gradient(90deg,#fffaf2 0 1px,#e8dcc8 1px 2px)" }}
        />
        <div className="absolute inset-0 overflow-hidden rounded-r-md rounded-l-[3px] bg-page shadow-book">
          <Image
            src={book.cover}
            alt={`Cover of ${book.titleEn ?? book.title} by ${book.author}`}
            fill
            sizes={sizes}
            quality={90}
            priority={priority}
            className={clsx("object-cover transition-opacity duration-500", swap && "group-hover/cover:opacity-0")}
          />
          {swap && (
            <Image
              src={book.backCover}
              alt=""
              fill
              sizes={sizes}
              className="object-cover opacity-0 transition-opacity duration-500 group-hover/cover:opacity-100"
            />
          )}
          {/* spine shading + gloss */}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-[7%] bg-gradient-to-r from-black/35 via-white/15 to-transparent" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/0 to-white/20" />
        </div>
      </div>
    </div>
  );
}
