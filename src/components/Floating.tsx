"use client";

import Link from "next/link";
import { analyticsConfigured } from "@/lib/analytics";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { useShop, useHydrated } from "@/lib/store";
import { whatsappLink } from "@/lib/site";
import { scrollToTarget } from "./SmoothScroll";
import { ArrowUp, WhatsApp } from "./Icons";

export function FloatingButtons() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 600);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <div className="fixed bottom-20 right-3 z-40 flex flex-col items-end gap-2 md:bottom-6 md:right-6 md:gap-3">
      <button
        onClick={() => scrollToTarget(0)}
        aria-label="Back to top"
        tabIndex={show ? 0 : -1}
        className={clsx("grid h-9 w-9 place-items-center rounded-full bg-white md:h-11 md:w-11 text-ink shadow-soft ring-1 ring-ink/10 transition-all duration-300 hover:-translate-y-1 hover:bg-gold", show ? "opacity-100" : "pointer-events-none translate-y-3 opacity-0")}
      >
        <ArrowUp size={18} />
      </button>
      <a
        href={whatsappLink("Hi Tales by Anju! I have a question about a book.")}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="grid h-12 w-12 place-items-center rounded-full bg-[#1F7A4D] md:h-14 md:w-14 text-white shadow-soft transition hover:-translate-y-1 hover:scale-105"
      >
        <WhatsApp size={28} />
      </a>
    </div>
  );
}

export function CookieBanner() {
  const consent = useShop((s) => s.cookieConsent);
  const set = useShop((s) => s.setCookieConsent);
  const hydrated = useHydrated((s) => s.hydrated);
  if (!hydrated || consent) return null;
  return (
    <div role="region" aria-label="Cookie consent" className="fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-2xl rounded-3xl bg-white p-5 shadow-2xl ring-1 ring-ink/10 sm:inset-x-6 md:flex md:items-center md:gap-6">
      <p className="text-sm text-ink/80">
        🍪 We use essential cookies and local storage to keep your cart, wishlist and preferences.
        {analyticsConfigured() && " If you accept, we also use Google Analytics and the Meta Pixel to see which books people look at and buy."} Read our{" "}
        <Link href="/policies/privacy" className="font-semibold underline">privacy policy</Link>.
      </p>
      <div className="mt-3 flex shrink-0 gap-2 md:mt-0">
        <button onClick={() => set("declined")} className="btn-ghost btn-sm">Essential only</button>
        <button onClick={() => set("accepted")} className="btn-gold btn-sm">Accept</button>
      </div>
    </div>
  );
}
