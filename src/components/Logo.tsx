import Link from "next/link";
import clsx from "clsx";

/** Open book + quill. `light` swaps the ink outlines for cream so it reads on dark backgrounds. */
export function LogoMark({ className, light = false }: { className?: string; light?: boolean }) {
  const line = light ? "#FBF3EA" : "#2B1B14";
  return (
    <svg viewBox="0 0 48 40" className={className} aria-hidden>
      {/* open book */}
      <path d="M4 12c6-3 13-3 20 1v24c-7-4-14-4-20-1V12Z" fill={light ? "#3D2A20" : "#FBF3EA"} stroke={line} strokeWidth="2" strokeLinejoin="round" />
      <path d="M44 12c-6-3-13-3-20 1v24c7-4 14-4 20-1V12Z" fill={light ? "#4A3428" : "#F3E6D3"} stroke={line} strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 18c4-1.5 8-1.5 12 0M8 23c4-1.5 8-1.5 12 0M28 18c4-1.5 8-1.5 12 0" stroke="#D4A24C" strokeWidth="1.4" strokeLinecap="round" />
      {/* quill */}
      <path d="M38 2c-6 3-10 9-12 17 4-3 9-7 12-17Z" fill="#D4A24C" stroke={line} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M26 19l5-9" stroke={line} strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={clsx("group inline-flex items-center gap-2", className)}>
      <LogoMark light={light} className="h-8 w-10 shrink-0 transition-transform duration-300 group-hover:-rotate-6 sm:h-9 sm:w-11" />
      <span className={clsx("font-display leading-none", light ? "text-cream" : "text-ink")}>
        <span className="block whitespace-nowrap text-[1.15rem] font-bold tracking-tight sm:text-[1.35rem]">
          Tales <em className={clsx("font-medium", light ? "text-gold-light" : "text-gold-dark")}>by</em> Anju
        </span>
        <span className={clsx("mt-1 hidden whitespace-nowrap font-sans text-[8.5px] font-medium uppercase tracking-[0.16em] sm:block", light ? "text-cream/70" : "text-muted")}>
          Stories worth turning pages for
        </span>
      </span>
    </Link>
  );
}
