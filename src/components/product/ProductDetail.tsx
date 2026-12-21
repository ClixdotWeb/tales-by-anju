"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { motion, AnimatePresence } from "framer-motion";
import type { Book } from "@/lib/types";
import { deliveryEstimate, useCategory, useBook, useCatalog, useShop, useUI, useHydrated, useData } from "@/lib/store";
import { shippingRateLines } from "@/lib/shop";
import { formatPrice, shopCurrency } from "@/lib/currency";
import { track } from "@/lib/analytics";
import { useCartActions, usePrice } from "@/lib/hooks";
import { whatsappLink, site } from "@/lib/site";
import { Badges, BookTitle, Breadcrumbs, Price, QtyStepper, SectionHeading, Stars } from "../ui";
import ProductCard from "../ProductCard";
import Carousel from "../Carousel";
import BookCover from "../BookCover";
import { Compare, Heart, Share, Truck, WhatsApp, Shield, Pen, Check } from "../Icons";
import Reviews from "./Reviews";
import { TaxNote } from "../ui";

/* ---------- Image gallery with hover zoom & thumbnails ---------- */
function ImageGallery({ book }: { book: Book }) {
  const images = [
    { src: book.cover, alt: `Front cover of ${book.titleEn ?? book.title}` },
    { src: book.backCover, alt: `Back cover of ${book.titleEn ?? book.title}` },
  ];
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);

  return (
    <div className="lg:sticky lg:top-24">
      <div className="relative rounded-4xl bg-page p-8 sm:p-12">
        <Badges book={book} className="absolute left-4 top-4 z-10" />
        {active === 0 ? (
          <div className="shelf mx-auto w-[70%] max-w-[320px]">
            <BookCover book={book} tilt priority sizes="(max-width:768px) 70vw, 320px" />
          </div>
        ) : (
          <div
            className="relative mx-auto aspect-[2/3] w-[70%] max-w-[320px] cursor-zoom-in overflow-hidden rounded-md shadow-book"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
            }}
            onPointerLeave={() => setZoom(null)}
          >
            <Image
              src={images[active].src}
              alt={images[active].alt}
              fill
              sizes="320px"
              className="object-cover transition-transform duration-200"
              style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
            />
          </div>
        )}
        <p className="mt-8 text-center text-xs text-muted">{active === 0 ? "Hover to tilt the book" : "Hover to zoom"}</p>
      </div>
      <div className="mt-4 flex justify-center gap-3" role="tablist" aria-label="Book images">
        {images.map((img, i) => (
          <button
            key={img.src}
            role="tab"
            aria-selected={active === i}
            aria-label={i === 0 ? "Front cover" : "Back cover"}
            onClick={() => setActive(i)}
            className={clsx("relative h-24 w-16 overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-cream transition", active === i ? "ring-gold" : "ring-transparent opacity-70 hover:opacity-100")}
          >
            <Image src={img.src} alt="" fill sizes="64px" className="object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Tabs ---------- */
const TABS = ["Description", "Details", "Reviews", "Shipping & returns"] as const;

function Tabs({ book }: { book: Book }) {
  const shippingRates = useData((s) => s.shipping);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Description");
  const cat = useCategory(book.category);
  return (
    <section className="container mt-16" aria-label="Book information">
      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-ink/10" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            onClick={() => setTab(t)}
            className={clsx("relative whitespace-nowrap px-5 py-3 font-serif text-lg transition", tab === t ? "font-bold text-ink" : "text-muted hover:text-ink")}
          >
            {t}{t === "Reviews" && ` (${book.reviewCount})`}
            {tab === t && <motion.span layoutId="tab-underline" className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-gold" />}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="prose-tba max-w-3xl py-8">
          {tab === "Description" && (
            <>
              <p>{book.description}</p>
              {book.descriptionMl && <p lang="ml">{book.descriptionMl}</p>}
              <p>
                {book.signed ? "Copies from Tales by Anju are personally signed by the author while stocks last. " : ""}
                Every order is packed by hand in recycled paper and ships from our store in Kochi.
              </p>
            </>
          )}
          {tab === "Details" && (
            <dl className="grid max-w-lg grid-cols-[140px_1fr] gap-y-2 text-sm">
              {[
                ["Author", book.author], ["Category", cat?.name], ["Language", book.language], ["Format", book.format],
                ["Pages", book.pages], ["Publisher", book.publisher], ["Published", new Date(book.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })],
                ["ISBN", book.isbn], ["SKU", `TBA-${book.id}`],
              ].map(([k, v]) => (<Fragment key={String(k)}><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></Fragment>))}
            </dl>
          )}
          {tab === "Reviews" && <Reviews book={book} />}
          {tab === "Shipping & returns" && (
            <>
              <ul>
                {shippingRateLines(shippingRates, formatPrice).map((t) => <li key={t}>{t}</li>)}
                <li>Pre-orders ship on release day. eBooks are delivered instantly by email.</li>
              </ul>
              <p>Received a damaged or wrong book? Tell us within 7 days for a free replacement or a full refund. <Link href="/policies/returns" className="underline">Read our returns policy</Link>.</p>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

/* ---------- Frequently bought together ---------- */
function BoughtTogether({ book, others }: { book: Book; others: Book[] }) {
  const items = [book, ...others.filter((b) => b.status !== "out_of_stock").slice(0, 2)];
  const [sel, setSel] = useState(items.map(() => true));
  const price = usePrice();
  const add = useShop((s) => s.addToCart);
  const { toast, setCartOpen } = useUI.getState();
  const chosen = items.filter((_, i) => sel[i]);
  const total = chosen.reduce((s, b) => s + b.price, 0);
  if (items.length < 2) return null;
  return (
    <section className="container mt-6" aria-labelledby="fbt-h">
      <div className="card p-6 md:p-8">
        <h2 id="fbt-h" className="text-2xl font-bold">Frequently bought together</h2>
        <div className="mt-6 flex flex-col gap-8 lg:flex-row lg:items-center">
          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {items.map((b, i) => (
              <div key={b.id} className="flex items-center gap-3">
                {i > 0 && <span className="text-2xl text-muted">+</span>}
                <Link href={`/book/${b.slug}`} className={clsx("relative h-24 w-16 shrink-0 overflow-hidden sm:h-32 sm:w-[86px] rounded shadow-book transition", !sel[i] && "opacity-40")}>
                  <Image src={b.cover} alt={b.titleEn ?? b.title} fill sizes="86px" className="object-cover" />
                </Link>
              </div>
            ))}
          </div>
          <div className="flex-1 space-y-2">
            {items.map((b, i) => (
              <label key={b.id} className="flex items-center gap-3 text-sm">
                <input type="checkbox" checked={sel[i]} onChange={() => setSel((s) => s.map((v, k) => (k === i ? !v : v)))} className="h-4 w-4 accent-[#A87A2A]" />
                <span className="flex-1">{i === 0 && <strong>This book: </strong>}{b.titleEn ?? b.title}</span>
                <span className="font-semibold">{price(b.price)}</span>
              </label>
            ))}
          </div>
          <div className="text-center md:text-right">
            <p className="text-sm text-muted">Total for {chosen.length}</p>
            <p className="font-serif text-2xl font-bold">{price(total)}</p>
            <button
              className="btn-gold mt-3 whitespace-nowrap"
              disabled={!chosen.length}
              onClick={() => { chosen.forEach((b) => add(b.id, 1)); toast(`Added ${chosen.length} books to your cart`); setCartOpen(true); }}
            >
              Add selected to cart
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Recently viewed (localStorage) ---------- */
export function RecentlyViewed({ exclude }: { exclude?: string }) {
  const recent = useShop((s) => s.recent);
  const hydrated = useHydrated((s) => s.hydrated);
  const catalog = useCatalog();
  const list = useMemo(() => recent.filter((id) => id !== exclude).map((id) => catalog.find((b) => b.id === id)).filter(Boolean) as Book[], [recent, catalog, exclude]);
  if (!hydrated || list.length === 0) return null;
  return (
    <section className="section container" aria-labelledby="rv-h">
      <SectionHeading id="rv-h" eyebrow="Pick up where you left off" title="Recently viewed" />
      <Carousel label="Recently viewed">{list.map((b) => <ProductCard key={b.id} book={b} />)}</Carousel>
    </section>
  );
}

/* ---------- Main ---------- */
export default function ProductDetail({ book: seed, related, byAuthor }: { book: Book; related: Book[]; byAuthor: Book[] }) {
  const book = useBook(seed);
  const hydratedForTracking = useHydrated((s) => s.hydrated);
  // After the saved cookie choice is loaded, so a visitor who accepted is counted on their first page too.
  useEffect(() => {
    if (hydratedForTracking) track("view_item", { currency: shopCurrency(), value: book.price, items: [{ id: book.id, name: book.titleEn ?? book.title, price: book.price }] });
  }, [book.id, hydratedForTracking]); // eslint-disable-line react-hooks/exhaustive-deps
  const [qty, setQty] = useState(1);
  const [pin, setPin] = useState("");
  const [estimate, setEstimate] = useState<string | null>(null);
  const actions = useCartActions();
  const add = useShop((s) => s.addToCart);
  const pushRecent = useShop((s) => s.pushRecent);
  const hydrated = useHydrated((s) => s.hydrated);
  const inWish = useShop((s) => s.wishlist.includes(book.id)) && hydrated;
  const inCompare = useShop((s) => s.compare.includes(book.id)) && hydrated;
  const toast = useUI((s) => s.toast);
  const router = useRouter();
  const cat = useCategory(book.category);
  const oos = book.status === "out_of_stock";
  const name = book.titleEn ?? book.title;

  useEffect(() => { if (hydrated) pushRecent(book.id); }, [book.id, hydrated, pushRecent]);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: name, text: `${name} by ${book.author} at ${site.name}`, url });
      else { await navigator.clipboard.writeText(url); toast("Link copied to clipboard"); }
    } catch { /* user cancelled */ }
  };
  const buyNow = () => { if (oos) return; add(book.id, qty); router.push("/checkout"); };
  const stockLine = oos
    ? { t: "Out of stock: message us to reserve the next print run", c: "text-[#7A2E2E]" }
    : book.status === "preorder"
      ? { t: `Pre-order: ships on ${new Date(book.releaseDate!).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`, c: "text-gold-dark" }
      : book.format === "eBook"
        ? { t: "Instant download after purchase", c: "text-[#2F6B3A]" }
        : book.stock <= 10
          ? { t: `Only ${book.stock} left in stock`, c: "text-[#A0521D]" }
          : { t: "In stock: ready to ship", c: "text-[#2F6B3A]" };

  return (
    <>
      <div className="container pt-6">
        <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/shop", label: "Shop" }, ...(cat ? [{ href: `/category/${cat.slug}`, label: cat.name }] : []), { label: name }]} />
      </div>

      <section className="container mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <ImageGallery book={book} />

        <div>
          <p className="eyebrow">{cat?.name} · {book.language}</p>
          <h1 className="mt-2 text-4xl font-bold leading-tight md:text-5xl"><BookTitle book={book} /></h1>
          <p className="mt-2 text-lg">by <Link href={`/shop?author=${book.authorSlug}`} className="font-semibold underline decoration-gold decoration-2 underline-offset-4 hover:text-gold-dark">{book.author}</Link></p>
          <div className="mt-3 flex items-center gap-3">
            <Stars rating={book.rating} size={18} />
            {book.reviewCount > 0 && <span className="text-sm text-muted">{book.rating.toFixed(1)} · {book.reviewCount} reviews</span>}
          </div>

          <Price book={book} large className="mt-6" />
          <p className="mt-1 text-xs text-muted"><TaxNote /> Shipping is calculated at checkout.</p>
          <p className={clsx("mt-4 flex items-center gap-2 text-sm font-semibold", stockLine.c)}><span className="h-2 w-2 rounded-full bg-current" /> {stockLine.t}</p>

          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Language", book.language], ["Format", book.format], ["Pages", book.pages], ["Publisher", book.publisher]].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-ink/5">
                <dt className="text-[11px] uppercase tracking-wider text-muted">{k}</dt>
                <dd className="mt-0.5 text-sm font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted">ISBN {book.isbn}</p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <QtyStepper value={qty} onChange={setQty} max={book.format === "eBook" ? 1 : Math.max(1, Math.min(99, book.status === "in_stock" ? book.stock : 99))} />
            <button onClick={() => actions.add(book, qty)} disabled={oos} className="btn-outline flex-1 whitespace-nowrap py-3 sm:flex-none sm:px-8">
              {oos ? "Sold out" : book.status === "preorder" ? "Pre-order" : "Add to cart"}
            </button>
            <button onClick={buyNow} disabled={oos} className="btn-gold w-full whitespace-nowrap py-3 sm:w-auto sm:flex-none sm:px-8">Buy now</button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => actions.wishlist(book)} aria-pressed={inWish} className={clsx("btn-ghost btn-sm ring-1 ring-ink/10", inWish && "text-[#B23A3A]")}>
              <Heart size={16} fill={inWish ? "currentColor" : "none"} /> {inWish ? "Wishlisted" : "Wishlist"}
            </button>
            <button onClick={() => actions.compare(book)} aria-pressed={inCompare} className={clsx("btn-ghost btn-sm ring-1 ring-ink/10", inCompare && "bg-gold/30")}>
              <Compare size={16} /> {inCompare ? "Comparing" : "Compare"}
            </button>
            <button onClick={share} className="btn-ghost btn-sm ring-1 ring-ink/10"><Share size={16} /> Share</button>
            <a href={whatsappLink(`Hi! I'd like to order "${name}" by ${book.author} (ISBN ${book.isbn}), quantity ${qty}.`)} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-[#1F7A4D] text-white hover:bg-[#17603C]">
              <WhatsApp size={16} /> Order on WhatsApp
            </a>
          </div>

          {/* Delivery estimate */}
          <form
            className="mt-8 rounded-3xl bg-page/70 p-5"
            onSubmit={(e) => { e.preventDefault(); setEstimate(deliveryEstimate(pin) ?? "Please enter a valid pincode, UK postcode or country."); }}
          >
            <label htmlFor="pin" className="flex items-center gap-2 text-sm font-semibold"><Truck size={18} /> Check delivery</label>
            <div className="mt-3 flex gap-2">
              <input id="pin" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="Pincode, UK postcode or country" className="input" />
              <button className="btn-ink shrink-0">Check</button>
            </div>
            {estimate && <p className="mt-2 flex items-center gap-2 text-sm" role="status"><Check size={16} className="text-[#2F6B3A]" /> {estimate}</p>}
          </form>

          <ul className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
            <li className="flex items-center gap-2"><Shield size={18} className="text-gold-dark" /> Secure checkout</li>
            <li className="flex items-center gap-2"><Truck size={18} className="text-gold-dark" /> Ships worldwide</li>
            {book.signed && <li className="flex items-center gap-2"><Pen size={18} className="text-gold-dark" /> Author signed</li>}
          </ul>
        </div>
      </section>

      <Tabs book={book} />
      <BoughtTogether book={book} others={related} />

      {byAuthor.length > 0 && (
        <section className="section container" aria-labelledby="mba-h">
          <SectionHeading id="mba-h" eyebrow={book.author} title="More by this author" href={`/shop?author=${book.authorSlug}`} />
          <Carousel label="More by this author">{byAuthor.map((b) => <ProductCard key={b.id} book={b} />)}</Carousel>
        </section>
      )}
      <section className={clsx("container", byAuthor.length ? "" : "section")} aria-labelledby="rel-h">
        <SectionHeading id="rel-h" eyebrow="You may also like" title="Related books" href={`/category/${book.category}`} />
        <Carousel label="Related books">{related.map((b) => <ProductCard key={b.id} book={b} />)}</Carousel>
      </section>
      <RecentlyViewed exclude={book.id} />

      {/* Sticky mobile add-to-cart */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-ink/10 bg-cream/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{name}</p>
          <Price book={book} className="text-sm" />
        </div>
        <button onClick={() => actions.add(book, qty)} disabled={oos} className="btn-gold">{oos ? "Sold out" : book.status === "preorder" ? "Pre-order" : "Add to cart"}</button>
      </div>
      <div className="h-16 md:hidden" aria-hidden />
    </>
  );
}

export function BookNotFound() {
  return (
    <section className="container py-24 text-center">
      <h1 className="text-4xl font-bold">We couldn&apos;t find that book</h1>
      <p className="mt-3 text-muted">It may have sold out or moved shelves.</p>
      <Link href="/shop" className="btn-gold mt-6">Browse all books</Link>
    </section>
  );
}
