import Link from "next/link";
import Image from "next/image";
import { books, byCategory, byTag, categories, getBook } from "@/lib/books";
import Hero from "@/components/home/Hero";
import BookShelf from "@/components/home/BookShelf";
import Countdown from "@/components/home/Countdown";
import Testimonials from "@/components/home/Testimonials";
import Marquee from "@/components/Marquee";
import Carousel from "@/components/Carousel";
import ProductCard from "@/components/ProductCard";
import BookCover from "@/components/BookCover";
import Gallery from "@/components/Gallery";
import NewsletterForm from "@/components/Newsletter";
import { Reveal, Stagger, RevealItem } from "@/components/Reveal";
import { SectionHeading } from "@/components/ui";
import { Instagram, Pen } from "@/components/Icons";
import { site } from "@/lib/site";

export default function HomePage() {
  const recent = byTag("recent").sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 6);
  const favourites = byTag("favourite").sort((a, b) => b.rating - a.rating).slice(0, 8);
  const signed = books.filter((b) => b.signed);
  const preorder = getBook("the-discovery-of-india")!;

  return (
    <>
      <Hero />

      <Marquee items={["500+ Authors", "1000+ Titles", "Fresh Reads & Timeless Favourites", "Trusted Home for Malayalam Books", "Shipping Worldwide"]} />

      {/* Top categories: simple round photos, all in one row on desktop */}
      <section className="section container" aria-labelledby="cats-h">
        <Reveal><SectionHeading eyebrow="Find your shelf" id="cats-h" title="Top Categories" href="/categories" linkLabel="Browse all" /></Reveal>
        <Stagger className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-x-4 sm:gap-y-8 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-9">
          {categories.map((c) => (
            <RevealItem key={c.slug} className="w-[27%] shrink-0 snap-start sm:w-auto">
              <Link href={`/category/${c.slug}`} className="group flex flex-col items-center text-center">
                <span className="relative block aspect-square w-full max-w-[128px] overflow-hidden rounded-full bg-page ring-2 ring-transparent ring-offset-4 ring-offset-cream transition-all duration-300 group-hover:ring-gold">
                  <Image
                    src={`/categories/${c.slug}.jpg`}
                    alt=""
                    fill
                    sizes="128px"
                    className="object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                </span>
                <span className="mt-3 text-sm font-semibold text-ink group-hover:text-gold-dark">{c.name}</span>
                <span className="text-xs text-muted">{byCategory(c.slug).length} books</span>
              </Link>
            </RevealItem>
          ))}
        </Stagger>
      </section>

      {/* Recent bestsellers: books standing on a shelf, with a vertical side label */}
      <section className="section container" aria-labelledby="recent-h">
        <div className="flex gap-6">
          <div className="hidden items-center md:flex">
            <span className="vertical-label">Recent Bestsellers</span>
          </div>
          <div className="min-w-0 flex-1 rounded-4xl bg-white p-4 shadow-card sm:p-6 md:p-10">
            <Reveal><SectionHeading eyebrow="Just landed" id="recent-h" title="Recent Bestsellers" href="/shop?sort=newest" /></Reveal>
            <Reveal><BookShelf books={recent} /></Reveal>
          </div>
        </div>
      </section>

      {/* All-time favourites */}
      <section className="section container" aria-labelledby="fav-h">
        <Reveal><SectionHeading eyebrow="Loved for years" id="fav-h" title="All-Time Favourites" href="/shop?sort=featured" /></Reveal>
        <Stagger className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
          {favourites.map((b) => <RevealItem key={b.id}><ProductCard book={b} /></RevealItem>)}
        </Stagger>
      </section>

      {/* Pre-order spotlight */}
      <section className="container" aria-labelledby="pre-h">
        <Reveal className="relative overflow-hidden rounded-4xl bg-ink px-6 py-12 text-cream md:px-14 md:py-16">
          <div aria-hidden className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-gold/25 blur-3xl" />
          <div className="relative grid items-center gap-10 md:grid-cols-[1.3fr_1fr]">
            <div>
              <p className="eyebrow text-gold-light">Pre-order spotlight · New print run</p>
              <h2 id="pre-h" className="mt-3 text-4xl font-bold md:text-5xl">{preorder.title}</h2>
              <p className="mt-2 text-cream/70">by {preorder.author} · Arriving {new Date(preorder.releaseDate!).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
              <p className="mt-4 max-w-lg text-cream/80">{preorder.description}</p>
              <div className="mt-6"><Countdown date={preorder.releaseDate!} /></div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={`/book/${preorder.slug}`} className="btn-gold px-7 py-3">Pre-order now</Link>
                <Link href="/pre-order" className="btn border border-cream/30 px-7 py-3 text-cream hover:bg-cream hover:text-ink">All pre-orders</Link>
              </div>
            </div>
            <div className="mx-auto w-56 md:w-64">
              <BookCover book={preorder} tilt sizes="260px" />
            </div>
          </div>
        </Reveal>
      </section>

      {/* Signed copies */}
      <section className="section container" aria-labelledby="signed-h">
        <Reveal><SectionHeading eyebrow="Personally signed" id="signed-h" title="Author Signed Copies" href="/shop?signed=1" /></Reveal>
        <p className="-mt-4 mb-6 flex items-center gap-2 text-sm text-muted"><Pen size={16} /> Signed by the author at our Kochi store. Limited numbers.</p>
        <Carousel label="Author signed copies">
          {signed.map((b) => <ProductCard key={b.id} book={b} />)}
        </Carousel>
      </section>

      {/* Testimonials */}
      <section className="section bg-page/60" aria-labelledby="t-h">
        <div className="container">
          <Reveal className="text-center">
            <p className="eyebrow">Kind words</p>
            <h2 id="t-h" className="section-title mt-1">From our readers</h2>
          </Reveal>
          <Reveal className="mt-6"><Testimonials /></Reveal>
        </div>
      </section>

      {/* Instagram strip */}
      <section className="section container" aria-labelledby="ig-h">
        <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow"><a href={site.social.instagram} target="_blank" rel="noopener noreferrer" className="hover:underline">@tales_by_anju</a></p>
            <h2 id="ig-h" className="section-title mt-1">From our shelves</h2>
          </div>
          <div className="flex gap-3">
            <Link href="/gallery" className="btn-outline">View gallery</Link>
            <a href={site.social.instagram} target="_blank" rel="noopener noreferrer" className="btn-ink"><Instagram size={18} /> Follow</a>
          </div>
        </Reveal>
        <Reveal><Gallery limit={6} strip /></Reveal>
      </section>

      {/* Newsletter */}
      <section className="container pb-10" aria-labelledby="nl-h">
        <Reveal className="grid items-center gap-8 rounded-4xl bg-gold/90 p-8 md:grid-cols-2 md:p-14">
          <div>
            <h2 id="nl-h" className="text-3xl font-bold md:text-4xl">Get a story in your inbox</h2>
            <p className="mt-2 text-ink/75">New arrivals, pre-order alerts and member-only offers. No spam, ever. Unsubscribe anytime.</p>
          </div>
          <NewsletterForm />
        </Reveal>
      </section>
    </>
  );
}
