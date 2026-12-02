import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Reveal, Stagger, RevealItem } from "@/components/Reveal";
import Marquee from "@/components/Marquee";
import { Globe, Pen, Gift, Shield, ChevronRight } from "@/components/Icons";

export const metadata: Metadata = {
  title: "About Us",
  description: "Tales by Anju is an independent bookshop from Kochi sending Malayalam and English books to readers around the world.",
};

export default function AboutPage() {
  return (
    <>
      {/* Photo header */}
      <section className="relative isolate overflow-hidden" aria-labelledby="about-h">
        <Image src="/about-hero.jpg" alt="" fill priority sizes="100vw" className="-z-20 object-cover object-center" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/90 via-ink/65 to-ink/25" />
        <div className="container py-20 text-cream md:py-28">
          <nav aria-label="Breadcrumb" className="text-sm text-cream/70">
            <ol className="flex items-center gap-1">
              <li><Link href="/" className="hover:text-cream hover:underline">Home</Link></li>
              <li aria-hidden><ChevronRight size={14} /></li>
              <li aria-current="page" className="font-medium text-cream">About Us</li>
            </ol>
          </nav>
          <h1 id="about-h" className="mt-6 max-w-2xl text-5xl font-bold leading-[1.1] md:text-6xl">About Tales by Anju</h1>
          <ul className="mt-8 flex flex-wrap gap-3 text-sm">
            {["Read before it's shelved", "Wrapped by hand", "Shipped to 30+ countries"].map((t) => (
              <li key={t} className="rounded-full bg-white/10 px-4 py-2 font-medium text-cream ring-1 ring-white/20 backdrop-blur-sm">{t}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Story: one large photo + text */}
      <section className="section container" aria-labelledby="story-h">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <Reveal className="relative aspect-[4/5] w-full overflow-hidden rounded-4xl shadow-soft sm:aspect-[4/3] lg:aspect-[4/5]">
            <Image
              src="/gallery/gallery-4.jpg"
              alt="Shelves full of books in a cosy bookshop"
              fill
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
            />
          </Reveal>
          <Reveal>
            <p className="eyebrow">How it began</p>
            <h2 id="story-h" className="section-title mt-2">One suitcase of books, and a promise</h2>
            <div className="prose-tba mt-6">
              <p>
                Tales by Anju started with a simple frustration. Friends who had moved abroad kept asking for Malayalam books they couldn&apos;t find anywhere, so Anju began packing a suitcase every time someone flew out of Kochi.
              </p>
              <p>
                The suitcase became a shelf, and the shelf became a shop. Today we work directly with authors and publishers to bring readers much-loved classics and new voices, in Malayalam, English and more.
              </p>
            </div>
            <blockquote className="mt-6 border-l-4 border-gold pl-5 text-lg font-semibold text-ink">
              &ldquo;Every book here has been read and loved by someone on our team.&rdquo;
            </blockquote>
            <Link href="/shop" className="btn-gold mt-8 px-7 py-3">Explore the shop</Link>
          </Reveal>
        </div>
      </section>

      <Marquee items={["Hand-picked", "Hand-wrapped", "Shipped with love", "Read by us first"]} dark={false} />

      <section className="section container">
        <Reveal className="mb-10 text-center"><p className="eyebrow">What we stand for</p><h2 className="section-title mt-1">Our promises</h2></Reveal>
        <Stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { Icon: Pen, t: "Author first", d: "We pay authors and small presses fairly and on time, and host signings at our store." },
            { Icon: Globe, t: "Worldwide reach", d: "Tracked delivery to India, the UK, the Gulf, North America and beyond." },
            { Icon: Gift, t: "Wrapped with care", d: "Recycled paper, a bookmark and a handwritten note in every parcel." },
            { Icon: Shield, t: "Honest service", d: "Damaged in transit? We replace it, no questions asked." },
          ].map(({ Icon, t, d }) => (
            <RevealItem key={t} className="card p-6">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-gold/20 text-gold-dark"><Icon /></span>
              <h3 className="mt-4 text-xl font-bold">{t}</h3>
              <p className="mt-2 text-sm text-muted">{d}</p>
            </RevealItem>
          ))}
        </Stagger>
      </section>

      <section className="container pb-16">
        <Reveal className="grid gap-6 rounded-4xl bg-ink p-10 text-center text-cream sm:grid-cols-4">
          {[["500+", "Authors"], ["1000+", "Titles"], ["30+", "Countries"], ["25k", "Happy readers"]].map(([n, l]) => (
            <div key={l}><p className="font-serif text-5xl font-bold text-gold">{n}</p><p className="mt-1 text-sm text-cream/70">{l}</p></div>
          ))}
        </Reveal>
      </section>
    </>
  );
}
