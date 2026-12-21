"use client";

import Link from "next/link";
import clsx from "clsx";
import { Star, ChevronRight } from "./Icons";
import { usePrice } from "@/lib/hooks";
import { useData } from "@/lib/data";
import type { Book } from "@/lib/types";
import { discountPct } from "@/lib/books";

export function Stars({ rating, count, size = 14, className }: { rating: number; count?: number; size?: number; className?: string }) {
  // No reviews: show nothing rather than empty stars.
  if (!rating) return null;
  return (
    <span className={clsx("inline-flex items-center gap-1", className)}>
      <span className="inline-flex" role="img" aria-label={`Rated ${rating.toFixed(1)} out of 5`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} size={size} filled={Math.max(0, Math.min(1, rating - i))} className="shrink-0" />
        ))}
      </span>
      {count !== undefined && <span className="text-xs text-muted">({count})</span>}
    </span>
  );
}

export function QtyStepper({ value, onChange, min = 1, max = 99, size = "md", label = "Quantity" }: {
  value: number; onChange: (n: number) => void; min?: number; max?: number; size?: "sm" | "md"; label?: string;
}) {
  const s = size === "sm" ? "h-8 w-8 text-sm" : "h-10 w-10";
  return (
    <div className="inline-flex items-center rounded-full border border-ink/15 bg-white" role="group" aria-label={label}>
      <button type="button" className={clsx(s, "rounded-full hover:bg-page disabled:opacity-40")} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Decrease quantity">−</button>
      <input
        aria-label={label}
        inputMode="numeric"
        className={clsx("w-8 bg-transparent text-center text-sm font-semibold focus:outline-none", size === "sm" && "w-6")}
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, "") || "0", 10);
          onChange(Math.max(min, Math.min(max, n || min)));
        }}
      />
      <button type="button" className={clsx(s, "rounded-full hover:bg-page disabled:opacity-40")} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Increase quantity">+</button>
    </div>
  );
}

export function Price({ book, className, large }: { book: Book; className?: string; large?: boolean }) {
  const price = usePrice();
  return (
    <span className={clsx("inline-flex flex-wrap items-baseline gap-2", className)}>
      <span className={clsx("font-bold text-ink", large ? "text-3xl font-serif" : "text-base")}>{price(book.price)}</span>
      {book.compareAt && book.compareAt > book.price && (
        <>
          <s className={clsx("text-muted", large ? "text-lg" : "text-sm")} aria-label={`Regular price ${price(book.compareAt)}`}>{price(book.compareAt)}</s>
          {large && <span className="badge bg-[#7A2E2E] text-white">Save {discountPct(book)}%</span>}
        </>
      )}
    </span>
  );
}

export function Badges({ book, className }: { book: Book; className?: string }) {
  const d = discountPct(book);
  return (
    <div className={clsx("flex flex-col items-start gap-1", className)}>
      {book.status === "out_of_stock" && <span className="badge bg-ink text-cream">Out of stock</span>}
      {book.status === "preorder" && <span className="badge bg-ink text-gold-light">Pre-order</span>}
      {d > 0 && <span className="badge bg-[#7A2E2E] text-white">-{d}%</span>}
      {book.isNew && <span className="badge bg-gold text-ink">New</span>}
      {book.signed && <span className="badge bg-white text-ink">✍ Signed</span>}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => (
          <li key={i} className="inline-flex items-center gap-1">
            {i > 0 && <ChevronRight size={14} className="opacity-60" />}
            {it.href ? (
              <Link href={it.href} className="hover:text-ink hover:underline">{it.label}</Link>
            ) : (
              <span aria-current="page" className="font-medium text-ink">{it.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHero({ title, eyebrow, children, crumbs }: { title: string; eyebrow?: string; children?: React.ReactNode; crumbs?: { href?: string; label: string }[] }) {
  return (
    <section className="relative overflow-hidden border-b border-ink/5 bg-page/60">
      <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/15 blur-3xl" />
      <div className="container relative py-10 md:py-14">
        {crumbs && <Breadcrumbs items={[{ href: "/", label: "Home" }, ...crumbs]} />}
        {eyebrow && <p className="eyebrow mt-4">{eyebrow}</p>}
        <h1 className="mt-2 text-4xl font-bold md:text-5xl">{title}</h1>
        {children && <div className="mt-3 max-w-2xl text-muted">{children}</div>}
      </div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, href, linkLabel = "View all", id }: { eyebrow?: string; title: string; href?: string; linkLabel?: string; id?: string }) {
  return (
    <div className="mb-6 grid grid-cols-[1fr_auto] items-center gap-x-4 md:mb-8 md:items-end">
      {eyebrow && <p className="eyebrow col-start-1 row-start-1">{eyebrow}</p>}
      <h2 id={id} className="section-title col-span-2 mt-1 md:col-span-1 md:row-start-2">{title}</h2>
      {href && (
        <Link
          href={href}
          className="group col-start-2 row-start-1 inline-flex items-center gap-1 justify-self-end whitespace-nowrap text-sm font-semibold text-ink hover:text-gold-dark md:row-start-2 md:pb-1"
        >
          {linkLabel} <ChevronRight size={16} className="transition-transform group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

export function BookTitle({ book, className }: { book: Book; className?: string }) {
  const lang = book.language === "Malayalam" ? "ml" : book.language === "Hindi" ? "hi" : "en";
  return (
    <span className={className}>
      <span lang={lang}>{book.title}</span>
      {book.titleEn && <span className="block text-[0.8em] font-normal italic text-muted">{book.titleEn}</span>}
    </span>
  );
}

export function EmptyState({ title, text, cta }: { title: string; text?: string; cta?: { href: string; label: string } }) {
  return (
    <div className="card mx-auto flex max-w-lg flex-col items-center px-6 py-14 text-center">
      <svg viewBox="0 0 120 80" className="mb-5 h-20 w-32" aria-hidden>
        <path d="M10 70h100" stroke="#C9AA82" strokeWidth="6" strokeLinecap="round" />
        <rect x="24" y="22" width="16" height="46" rx="2" fill="#D4A24C" />
        <rect x="44" y="30" width="14" height="38" rx="2" fill="#2B1B14" />
        <rect x="70" y="26" width="16" height="42" rx="2" fill="#F3E6D3" stroke="#C9AA82" transform="rotate(14 78 47)" />
      </svg>
      <h2 className="text-2xl font-bold">{title}</h2>
      {text && <p className="mt-2 text-muted">{text}</p>}
      {cta && <Link href={cta.href} className="btn-gold mt-6">{cta.label}</Link>}
    </div>
  );
}

/** "Prices include all applicable taxes", or, with Stripe Tax on, that tax is added at payment. */
export function TaxNote() {
  const atCheckout = useData((s) => s.taxAtCheckout);
  return <>{atCheckout ? "Tax is calculated at payment for your address." : "Prices include all applicable taxes."}</>;
}
