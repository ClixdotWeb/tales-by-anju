"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import clsx from "clsx";
import { Check, ChevronDown } from "./Icons";

type Option = string | { value: string; label: string };
const val = (o: Option) => (typeof o === "string" ? o : o.value);
const lab = (o: Option) => (typeof o === "string" ? o : o.label);

/**
 * Styled dropdown that replaces the browser's native <select> list.
 * variant "field" = full-width form input, "pill" = compact toolbar button.
 * Keyboard: ↑ ↓ Home End Enter Space Esc.
 */
export default function Select({ id, value, options, onChange, label, className, variant = "field", align = "left" }: {
  id?: string; value: string; options: Option[]; onChange: (v: string) => void; label?: string; className?: string;
  variant?: "field" | "pill"; align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const index = Math.max(0, options.findIndex((o) => val(o) === value));
  const [active, setActive] = useState(index);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    setActive(index);
    const close = (e: MouseEvent | TouchEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("touchstart", close); };
  }, [open, index]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const choose = (i: number) => { onChange(val(options[i])); setOpen(false); };
  const onKey = (e: KeyboardEvent) => {
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); setOpen(true); return; }
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); }
    else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
  };

  const pill = variant === "pill";
  return (
    <div ref={root} className={clsx("relative", className)}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKey}
        className={clsx(
          "flex items-center justify-between gap-2 text-left transition",
          pill
            ? "w-full rounded-full bg-page py-1.5 pl-3 pr-2.5 text-xs font-semibold text-ink hover:bg-gold/30 sm:text-sm"
            : "input",
          open && (pill ? "bg-gold/30" : "border-gold ring-2 ring-gold/30")
        )}
      >
        <span className="truncate">{lab(options[index])}</span>
        <ChevronDown size={pill ? 14 : 16} className={clsx("shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          data-lenis-prevent
          className={clsx(
            "absolute top-full z-40 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-ink/10 bg-white p-1.5 shadow-soft",
            pill ? "w-52" : "inset-x-0",
            pill && (align === "right" ? "right-0" : "left-0")
          )}
        >
          {options.map((o, i) => (
            <li
              key={val(o)}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={val(o) === value}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); choose(i); }}
              className={clsx(
                "flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm",
                i === active && "bg-page",
                val(o) === value ? "font-semibold text-ink" : "text-ink/80"
              )}
            >
              {lab(o)}
              {val(o) === value && <Check size={16} className="shrink-0 text-gold-dark" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
