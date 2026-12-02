"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useShop, useHydrated } from "@/lib/store";
import { ChevronLeft, ChevronRight, Close } from "./Icons";

const MESSAGES = [
  "Malayalam & English books delivered worldwide",
  "Free shipping in India on orders over ₹999",
  "Welcome to Tales by Anju: use TALES10 for 10% off your first order",
];

export default function AnnouncementBar() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const closed = useShop((s) => s.announcementClosed);
  const close = useShop((s) => s.closeAnnouncement);
  const hydrated = useHydrated((s) => s.hydrated);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((n) => (n + 1) % MESSAGES.length), 4500);
    return () => clearInterval(t);
  }, [paused]);

  if (hydrated && closed) return null;
  const go = (d: number) => setI((n) => (n + d + MESSAGES.length) % MESSAGES.length);

  return (
    <div className="relative z-[60] bg-ink text-cream" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} role="region" aria-label="Announcements">
      <div className="container flex h-10 items-center justify-center gap-2 !pr-10 text-xs sm:!pr-14 sm:text-sm">
        <button onClick={() => go(-1)} className="grid h-8 w-8 place-items-center rounded-full opacity-70 hover:opacity-100" aria-label="Previous announcement"><ChevronLeft size={16} /></button>
        <div className="relative h-5 flex-1 overflow-hidden text-center sm:max-w-xl" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={i} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.3 }} className="truncate">
              {MESSAGES[i]}
            </motion.p>
          </AnimatePresence>
        </div>
        <button onClick={() => go(1)} className="grid h-8 w-8 place-items-center rounded-full opacity-70 hover:opacity-100" aria-label="Next announcement"><ChevronRight size={16} /></button>
        <button onClick={close} className="absolute right-1 grid h-8 w-8 place-items-center rounded-full opacity-70 hover:opacity-100 sm:right-4" aria-label="Close announcement bar"><Close size={16} /></button>
      </div>
    </div>
  );
}
