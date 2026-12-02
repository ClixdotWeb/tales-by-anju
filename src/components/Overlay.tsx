"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import clsx from "clsx";
import { Close } from "./Icons";

type Props = {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
  variant?: "right" | "left" | "center" | "full";
  className?: string;
  hideClose?: boolean;
};

/** Accessible modal / drawer with focus trap, Escape to close and focus restore. */
export default function Overlay({ open, onClose, label, children, variant = "center", className, hideClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement as HTMLElement;
    const t = setTimeout(() => {
      const el = panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? panel.current?.querySelector<HTMLElement>("button, a, input");
      el?.focus();
    }, 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !panel.current) return;
      const f = panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      lastFocus.current?.focus?.();
    };
  }, [open, onClose]);

  const anim = {
    right: { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } },
    left: { initial: { x: "-100%" }, animate: { x: 0 }, exit: { x: "-100%" } },
    center: { initial: { opacity: 0, y: 24, scale: 0.97 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 16, scale: 0.98 } },
    full: { initial: { opacity: 0, y: -20 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -20 } },
  }[variant];

  return (
    <AnimatePresence>
      {open && (
        <div
          className={clsx("fixed inset-0 z-[80]", variant === "center" && "flex items-center justify-center p-4")}
          role="dialog"
          aria-modal="true"
          aria-label={label}
        >
          <motion.div
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            data-lenis-prevent
            {...anim}
            transition={{ type: "tween", ease: [0.22, 1, 0.36, 1], duration: 0.35 }}
            className={clsx(
              "absolute overflow-y-auto overscroll-contain bg-cream shadow-2xl",
              variant === "right" && "right-0 top-0 h-full w-full max-w-md",
              variant === "left" && "left-0 top-0 h-full w-[86%] max-w-sm",
              variant === "center" && "!relative max-h-[90vh] w-full max-w-4xl rounded-4xl",
              variant === "full" && "inset-x-0 top-0 max-h-screen",
              className
            )}
          >
            {!hideClose && (
              <button onClick={onClose} className="icon-btn absolute right-3 top-3 z-10 bg-white/80" aria-label="Close">
                <Close />
              </button>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
