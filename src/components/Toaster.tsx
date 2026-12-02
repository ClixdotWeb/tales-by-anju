"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { useUI } from "@/lib/store";
import { Check, Close } from "./Icons";

export default function Toaster() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismiss);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[95] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:left-auto sm:right-6 sm:items-end">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40 }}
            className={clsx(
              "pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-soft",
              t.tone === "error" ? "bg-[#7A2E2E] text-white" : "bg-ink text-cream"
            )}
            role="status"
          >
            <span className={clsx("grid h-6 w-6 shrink-0 place-items-center rounded-full", t.tone === "error" ? "bg-white/20" : "bg-gold text-ink")}>
              {t.tone === "error" ? "!" : <Check size={14} />}
            </span>
            <span className="flex-1">{t.message}</span>
            {t.action && (
              <Link href={t.action.href} onClick={() => dismiss(t.id)} className="font-semibold text-gold-light underline-offset-2 hover:underline">
                {t.action.label}
              </Link>
            )}
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="opacity-70 hover:opacity-100">
              <Close size={16} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
