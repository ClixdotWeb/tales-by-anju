"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Check, ChevronDown } from "./Icons";

type Option = string | { value: string; label: string };
const val = (o: Option) => (typeof o === "string" ? o : o.value);
const lab = (o: Option) => (typeof o === "string" ? o : o.label);

/**
 * Styled dropdown that replaces the browser's native <select> list.
 * variant "field" = full-width form input, "pill" = toolbar pill, "compact" = small box for table cells.
 * The option panel is rendered in a floating layer (portal) so scrolling/overflowing containers never clip it.
 * Keyboard: ↑ ↓ Home End Enter Space Esc.
 */
export default function Select({ id, value, options, onChange, label, className, buttonClassName, variant = "field", align = "left" }: {
  id?: string; value: string; options: Option[]; onChange: (v: string) => void; label?: string; className?: string;
  buttonClassName?: string; variant?: "field" | "pill" | "compact"; align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const index = Math.max(0, options.findIndex((o) => val(o) === value));
  const [active, setActive] = useState(index);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();

  // position the floating panel under (or above, if no room) the button
  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const place = () => {
      const r = btn.current!.getBoundingClientRect();
      const width = variant === "field" ? r.width : Math.max(r.width, 200);
      const panelH = Math.min(288, options.length * 42 + 12);
      const up = r.bottom + panelH + 12 > window.innerHeight && r.top > panelH + 12;
      const left = align === "right" ? Math.max(8, r.right - width) : Math.min(r.left, window.innerWidth - width - 8);
      setPos({ top: up ? r.top - panelH - 8 : r.bottom + 8, left, width, up });
    };
    place();
    // follow the button while the page scrolls; close only if it leaves the screen
    const onScroll = (e: Event) => {
      if (list.current && e.target instanceof Node && list.current.contains(e.target)) return; // scrolling inside the list
      const r = btn.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) setOpen(false);
      else place();
    };
    const onResize = () => setOpen(false);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    return () => { window.removeEventListener("resize", onResize); window.removeEventListener("scroll", onScroll, true); };
  }, [open, align, variant, options.length]);

  useEffect(() => {
    if (!open) return;
    setActive(index);
    const outside = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (!btn.current?.contains(t) && !list.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("touchstart", outside);
    return () => { document.removeEventListener("mousedown", outside); document.removeEventListener("touchstart", outside); };
  }, [open, index]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open, pos]);

  const choose = (i: number) => { onChange(val(options[i])); setOpen(false); btn.current?.focus(); };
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

  return (
    <div className={clsx("relative", className)}>
      <button
        ref={btn}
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
          "flex w-full items-center justify-between gap-2 text-left transition",
          variant === "field" && "input",
          variant === "pill" && "rounded-full bg-page py-1.5 pl-3 pr-2.5 text-xs font-semibold text-ink hover:bg-gold/30 sm:text-sm",
          variant === "compact" && "rounded-lg border border-ink/10 bg-white px-2.5 py-1.5 text-sm text-ink hover:border-ink/25",
          open && (variant === "field" ? "border-gold ring-2 ring-gold/30" : variant === "pill" ? "bg-gold/30" : "border-gold ring-2 ring-gold/20"),
          buttonClassName
        )}
      >
        <span className="truncate">{lab(options[index])}</span>
        <ChevronDown size={variant === "field" ? 16 : 14} className={clsx("shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && pos && typeof document !== "undefined" &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            role="listbox"
            data-lenis-prevent
            style={{ position: "fixed", top: pos.top, left: pos.left, width: pos.width }}
            className="z-[90] max-h-72 overflow-y-auto rounded-2xl border border-ink/10 bg-white p-1.5 shadow-soft"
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
          </ul>,
          document.body
        )}
    </div>
  );
}
