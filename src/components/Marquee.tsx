import clsx from "clsx";

/** Infinite scrolling text strip. Pauses on hover; stops for reduced motion. */
export default function Marquee({ items, className, dark = true }: { items: string[]; className?: string; dark?: boolean }) {
  const row = (hidden?: boolean) => (
    <ul className="flex shrink-0 items-center gap-8 pr-8" aria-hidden={hidden}>
      {items.map((t, i) => (
        <li key={i} className="flex items-center gap-8 whitespace-nowrap">
          <span className="font-serif text-xl italic md:text-2xl">{t}</span>
          <span aria-hidden className="text-gold">✦</span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className={clsx("group overflow-hidden py-5", dark ? "bg-ink text-cream" : "bg-page text-ink", className)}>
      <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused]">
        {row()}
        {row(true)}
      </div>
    </div>
  );
}
