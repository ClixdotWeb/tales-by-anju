"use client";

import clsx from "clsx";
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "./Icons";

/** Horizontal scroll-snap carousel with mouse drag, touch swipe and arrow buttons. */
export default function Carousel({
  children,
  label,
  itemClassName = "w-[46%] sm:w-[31%] lg:w-[23%] xl:w-[19%]",
  className,
  arrows = "top",
  dots = false,
}: {
  children: ReactNode;
  label: string;
  itemClassName?: string;
  className?: string;
  arrows?: "top" | "sides" | "none";
  /** Show a dot per slide under the track (for one-card-at-a-time sliders). */
  dots?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const [active, setActive] = useState(0);
  const count = Children.count(children);
  const drag = useRef({ down: false, x: 0, left: 0, moved: false });

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    const first = el.children[0] as HTMLElement | undefined;
    const second = el.children[1] as HTMLElement | undefined;
    const step = first && second ? second.offsetLeft - first.offsetLeft : el.clientWidth;
    if (step > 0) setActive(Math.round(el.scrollLeft / step));
  }, []);

  useEffect(() => {
    update();
    const el = track.current;
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const scrollBy = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const goTo = (i: number) => {
    const el = track.current;
    const slide = el?.children[i] as HTMLElement | undefined;
    if (el && slide) el.scrollTo({ left: slide.offsetLeft - (el.children[0] as HTMLElement).offsetLeft, behavior: "smooth" });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !track.current) return;
    drag.current = { down: true, x: e.clientX, left: track.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d.down || !track.current) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 5 && !d.moved) {
      d.moved = true;
      track.current.style.scrollSnapType = "none";
      track.current.style.cursor = "grabbing";
    }
    if (d.moved) track.current.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    const el = track.current;
    if (!drag.current.down || !el) return;
    drag.current.down = false;
    el.style.cursor = "";
    // re-enable snapping so it settles on a card
    requestAnimationFrame(() => (el.style.scrollSnapType = ""));
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  };

  const Btn = ({ dir }: { dir: 1 | -1 }) => (
    <button
      type="button"
      onClick={() => scrollBy(dir)}
      disabled={dir === -1 ? edges.start : edges.end}
      aria-label={dir === -1 ? `Previous ${label}` : `Next ${label}`}
      className={clsx(
        "icon-btn h-11 w-11 border border-ink/10 bg-white shadow-soft transition hover:bg-gold disabled:opacity-30 disabled:hover:bg-white",
        arrows === "sides" && "absolute top-1/2 z-10 hidden -translate-y-1/2 md:inline-flex",
        arrows === "sides" && (dir === -1 ? "-left-5" : "-right-5")
      )}
    >
      {dir === -1 ? <ChevronLeft /> : <ChevronRight />}
    </button>
  );

  return (
    <div className={clsx("relative", className)} role="region" aria-roledescription="carousel" aria-label={label}>
      {arrows === "top" && (
        <div className="absolute -top-[4.25rem] right-32 hidden gap-2 md:flex">
          <Btn dir={-1} />
          <Btn dir={1} />
        </div>
      )}
      {arrows === "sides" && (<><Btn dir={-1} /><Btn dir={1} /></>)}
      <div
        ref={track}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-8 pt-2 md:cursor-grab md:gap-6"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
      >
        {Children.map(children, (child, i) => (
          <div className={clsx("shrink-0 snap-start", itemClassName)} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${Children.count(children)}`}>
            {child}
          </div>
        ))}
      </div>
      {dots && count > 1 && (
        <div className="-mt-4 flex justify-center gap-1.5" aria-label={`${label}: choose slide`}>
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show ${i + 1} of ${count}`}
              aria-current={active === i}
              className="grid h-6 w-6 place-items-center"
            >
              <span className={clsx("block h-2 rounded-full transition-all", active === i ? "w-5 bg-gold" : "w-2 bg-ink/20")} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
