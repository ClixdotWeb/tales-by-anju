"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAnyOverlayOpen } from "@/lib/store";

let lenis: Lenis | null = null;

/** Smooth-scroll to a y position or element; falls back to native when Lenis is off. */
export function scrollToTarget(target: number | string | HTMLElement) {
  if (lenis) lenis.scrollTo(target as never, { offset: typeof target === "number" ? 0 : -90 });
  else if (typeof target === "number") window.scrollTo({ top: target, behavior: "smooth" });
  else (typeof target === "string" ? document.querySelector(target) : target)?.scrollIntoView({ behavior: "smooth" });
}

export default function SmoothScroll() {
  const overlayOpen = useAnyOverlayOpen();
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Touch devices already have native momentum scrolling; Lenis would only add a RAF loop there.
    const touch = window.matchMedia("(pointer: coarse)");
    if (reduce.matches || touch.matches) return;
    lenis = new Lenis({
      duration: 1.1,
      easing: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)), // ease-out expo
      smoothWheel: true,
      anchors: { offset: -90 },
    });
    let raf = 0;
    const loop = (time: number) => {
      lenis?.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  // Stop page scroll while a modal/drawer is open
  useEffect(() => {
    if (overlayOpen) {
      lenis?.stop();
      document.documentElement.style.overflow = "hidden";
    } else {
      lenis?.start();
      document.documentElement.style.overflow = "";
    }
  }, [overlayOpen]);

  // Reset to top on route change
  useEffect(() => {
    if (window.location.hash) return;
    lenis ? lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
