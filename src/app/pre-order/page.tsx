import type { Metadata } from "next";
import Link from "next/link";
import { getSnapshot } from "@/lib/server/data";
import { PageHero } from "@/components/ui";
import BookCover from "@/components/BookCover";
import Countdown from "@/components/home/Countdown";
import PreorderForm from "@/components/PreorderForm";
import { Reveal } from "@/components/Reveal";
import { Gift, Pen, Truck } from "@/components/Icons";

export const metadata: Metadata = { title: "Pre-Order", description: "Pre-order classics from their next print run at Tales by Anju, shipped the day new stock arrives." };

export default async function PreOrderPage() {
  const { books } = await getSnapshot();
  const list = books.filter((b) => b.status === "preorder").sort((a, b) => (a.releaseDate ?? "").localeCompare(b.releaseDate ?? ""));
  return (
    <>
      <PageHero title="Pre-Order" eyebrow="Coming soon to our shelves" crumbs={[{ label: "Pre-Order" }]}>
        Reserve books from their next print run. You pay now, and we ship the day the new stock reaches us.
      </PageHero>

      <section className="container grid gap-4 py-10 sm:grid-cols-3">
        {[
          { Icon: Truck, t: "Shipped on arrival", d: "Your copy leaves our store the day the new stock arrives." },
          { Icon: Pen, t: "Back-in-print classics", d: "Hard-to-find titles reserved for you from the new print run." },
          { Icon: Gift, t: "Price guarantee", d: "If the price drops before release, we refund the difference." },
        ].map(({ Icon, t, d }) => (
          <div key={t} className="card flex gap-4 p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold/20 text-gold-dark"><Icon /></span>
            <div><h2 className="font-serif text-lg font-semibold">{t}</h2><p className="text-sm text-muted">{d}</p></div>
          </div>
        ))}
      </section>

      <section className="container space-y-10 pb-16">
        {list.map((b, i) => (
          <Reveal key={b.id}>
            <article className={`grid items-center gap-8 rounded-4xl p-6 md:grid-cols-[260px_1fr] md:p-10 ${i % 2 ? "bg-white shadow-card" : "bg-page"}`}>
              <div className="shelf mx-auto w-44 md:w-52"><Link href={`/book/${b.slug}`}><BookCover book={b} tilt sizes="220px" /></Link></div>
              <div>
                <p className="eyebrow">Arriving {new Date(b.releaseDate!).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}{b.signed && " · Signed"}</p>
                <h2 className="mt-2 text-3xl font-bold" lang={b.language === "Malayalam" ? "ml" : undefined}>{b.title}</h2>
                {b.titleEn && <p className="italic text-muted">{b.titleEn}</p>}
                <p className="mt-1 text-sm text-muted">by {b.author} · {b.format} · {b.language}</p>
                <p className="mt-3 max-w-xl text-ink/80">{b.description}</p>
                <div className="mt-5"><Countdown date={b.releaseDate!} light /></div>
                <PreorderForm book={b} />
              </div>
            </article>
          </Reveal>
        ))}
      </section>
    </>
  );
}
