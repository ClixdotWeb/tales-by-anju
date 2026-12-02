"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { motion } from "framer-motion";
import { nav, site, whatsappLink } from "@/lib/site";
import { useCartLines, useShop, useUI, useHydrated } from "@/lib/store";
import { CURRENCIES, type Currency } from "@/lib/currency";
import { Logo } from "./Logo";
import Overlay from "./Overlay";
import { Bag, ChevronDown, Heart, Menu, Search, User, WhatsApp, Compare } from "./Icons";

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-ink">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function AccountMenu() {
  const [open, setOpen] = useState(false);
  const user = useShop((s) => s.user);
  const logout = useShop((s) => s.logout);
  const hydrated = useHydrated((s) => s.hydrated);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const u = hydrated ? user : null;
  const item = "block rounded-xl px-3 py-2 text-sm hover:bg-page";
  return (
    <div ref={ref} className="relative hidden sm:block">
      <button className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen((v) => !v)}>
        <User />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 w-56 rounded-2xl border border-ink/5 bg-white p-2 shadow-soft" onClick={() => setOpen(false)}>
          {u ? (
            <>
              <p className="px-3 py-2 text-xs text-muted">Signed in as<br /><strong className="text-sm text-ink">{u.name}</strong></p>
              <Link role="menuitem" href="/account" className={item}>My account & orders</Link>
              {u.role === "admin" && <Link role="menuitem" href="/admin" className={item}>Admin dashboard</Link>}
            </>
          ) : (
            <>
              <Link role="menuitem" href="/login" className={item}>Login</Link>
              <Link role="menuitem" href="/register" className={item}>Sign Up</Link>
            </>
          )}
          <Link role="menuitem" href="/wishlist" className={item}>Wishlist</Link>
          <Link role="menuitem" href="/compare" className={item}>Compare</Link>
          {u && <button role="menuitem" onClick={logout} className={clsx(item, "w-full text-left text-[#7A2E2E]")}>Log out</button>}
        </div>
      )}
    </div>
  );
}

export function CurrencySelect({ className }: { className?: string }) {
  const currency = useShop((s) => s.currency);
  const setCurrency = useShop((s) => s.setCurrency);
  const hydrated = useHydrated((s) => s.hydrated);
  return (
    <label className={clsx("relative inline-flex items-center", className)}>
      <span className="sr-only">Currency</span>
      <select
        value={hydrated ? currency : "INR"}
        onChange={(e) => setCurrency(e.target.value as Currency)}
        className="appearance-none rounded-full bg-transparent py-2 pl-3 pr-7 text-xs font-semibold hover:bg-page focus:outline-none"
      >
        {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2" />
    </label>
  );
}

export default function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { setSearchOpen, setCartOpen, setMenuOpen } = useUI.getState();
  const menuOpen = useUI((s) => s.menuOpen);
  const { count } = useCartLines();
  const wish = useShop((s) => s.wishlist.length);
  const hydrated = useHydrated((s) => s.hydrated);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 20);
      if (Math.abs(y - last) > 6) {
        setHidden(y > last && y > 400);
        last = y;
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setMenuOpen(false), [pathname, setMenuOpen]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <header
        className={clsx(
          "sticky top-0 z-50 transition-[transform,background-color,box-shadow] duration-300",
          scrolled
            ? "bg-cream/80 shadow-[0_6px_24px_-18px_rgba(43,27,20,.5)] backdrop-blur-md"
            : pathname === "/"
              ? "bg-transparent" // home: the hero photo continues up behind the header
              : "bg-cream",
          hidden && !menuOpen ? "-translate-y-full" : "translate-y-0"
        )}
      >
        <div className="container flex h-[72px] items-center gap-3">
          <button className="icon-btn lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}>
            <Menu />
          </button>
          <Logo className="mr-auto lg:mr-0" />

          <nav aria-label="Main" className="mx-auto hidden lg:block">
            <ul className="flex items-center gap-1 xl:gap-3">
              {nav.map((n) => (
                <li key={n.href} className="relative">
                  <Link
                    href={n.href}
                    aria-current={isActive(n.href) ? "page" : undefined}
                    className={clsx("relative block whitespace-nowrap px-2.5 py-2 text-[13px] transition-colors", isActive(n.href) ? "font-semibold text-ink" : "font-medium text-ink/65 hover:text-ink")}
                  >
                    {n.label}
                  </Link>
                  {isActive(n.href) && (
                    <motion.span layoutId="nav-dot" className="absolute -bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-gold" transition={{ type: "spring", stiffness: 400, damping: 34 }} />
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-0.5">
            <button className="icon-btn" onClick={() => setSearchOpen(true)} aria-label="Search">
              <Search />
            </button>
            <CurrencySelect className="hidden md:inline-flex lg:hidden xl:inline-flex" />
            <AccountMenu />
            <Link href="/wishlist" className="icon-btn hidden sm:inline-flex" aria-label={`Wishlist, ${hydrated ? wish : 0} items`}>
              <Heart />
              <Count n={hydrated ? wish : 0} />
            </Link>
            <button className="icon-btn xl:hidden" onClick={() => setCartOpen(true)} aria-label={`Cart, ${hydrated ? count : 0} items`}>
              <Bag />
              <Count n={hydrated ? count : 0} />
            </button>
            <button
              onClick={() => setCartOpen(true)}
              className="ml-2 hidden items-center gap-2 rounded-full bg-ink py-2.5 pl-4 pr-5 text-[13px] font-semibold text-cream transition hover:-translate-y-0.5 hover:bg-ink-soft xl:inline-flex"
            >
              <Bag size={17} /> Cart
              <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-ink">{hydrated ? count : 0}<span className="sr-only"> items</span></span>
            </button>
          </div>
        </div>
      </header>

      <Overlay open={menuOpen} onClose={() => setMenuOpen(false)} variant="left" label="Menu">
        <div className="flex min-h-full flex-col p-6">
          <Logo />
          <nav aria-label="Mobile" className="mt-8">
            <ul className="space-y-1">
              {nav.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} onClick={() => setMenuOpen(false)} className={clsx("block rounded-full px-4 py-3 font-serif text-lg", isActive(n.href) ? "bg-gold font-bold" : "hover:bg-page")}>
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-6 grid grid-cols-2 gap-2 border-t border-ink/10 pt-6 text-sm">
            <Link href="/login" onClick={() => setMenuOpen(false)} className="btn-outline btn-sm">Login</Link>
            <Link href="/register" onClick={() => setMenuOpen(false)} className="btn-ink btn-sm">Sign Up</Link>
            <Link href="/wishlist" onClick={() => setMenuOpen(false)} className="btn-ghost btn-sm"><Heart size={16} /> Wishlist</Link>
            <Link href="/compare" onClick={() => setMenuOpen(false)} className="btn-ghost btn-sm"><Compare size={16} /> Compare</Link>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-sm text-muted">Currency</span>
            <CurrencySelect />
          </div>
          <a href={whatsappLink("Hi Tales by Anju!")} target="_blank" rel="noopener noreferrer" className="btn mt-auto bg-[#1F7A4D] text-white">
            <WhatsApp size={18} /> Chat on WhatsApp
          </a>
          <a href={site.social.whatsappGroup} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm mt-2 w-full">
            Join our WhatsApp group
          </a>
          <p className="mt-3 text-center text-xs text-muted">{site.email}</p>
        </div>
      </Overlay>
    </>
  );
}
