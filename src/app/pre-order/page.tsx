import type { Metadata } from "next";
import { getSnapshot } from "@/lib/server/data";
import { PageHero } from "@/components/ui";
import PreorderForm from "@/components/PreorderForm";
import { Reveal } from "@/components/Reveal";
import { Gift, Pen, Truck } from "@/components/Icons";
import FeaturedPreBooks from "@/components/prebook/FeaturedPreBook";
import FavoritesForm from "@/components/prebook/FavoritesForm";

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

      {/* ---------- Option 1: featured books, direct pre-book ---------- */}
      <section className="container pb-6 pt-4" aria-labelledby="prebook-now-h">
        <Reveal className="text-center">
          <p className="eyebrow">Option 1 · Featured releases</p>
          <h2 id="prebook-now-h" className="section-title mt-1">Pre-book Now</h2>
          <p className="mt-2 text-muted">Be the first to get our upcoming releases</p>
        </Reveal>
        <div className="mt-8"><FeaturedPreBooks /></div>
      </section>

      {/* divider */}
      <div className="container py-8" role="presentation">
        <div className="flex items-center gap-4">
          <span className="h-px flex-1 bg-ink/15" />
          <span className="rounded-full bg-page px-4 py-2 text-sm font-semibold text-ink/80">Can&apos;t find your book above?</span>
          <span className="h-px flex-1 bg-ink/15" />
        </div>
      </div>

      {/* ---------- Option 2: general pre-book request ---------- */}
      <section className="container pb-16" aria-labelledby="fav-form-h">
        <div className="mx-auto max-w-3xl">
          <Reveal className="text-center">
            <p className="eyebrow">Option 2 · Any book</p>
            <h2 id="fav-form-h" className="section-title mt-1">Pre-book Your Favorites</h2>
            <p className="mt-2 text-muted">Looking for a different book? Tell us and we&apos;ll reserve it for you.</p>
          </Reveal>
          <div className="mt-8"><FavoritesForm /></div>
        </div>
      </section>

      {/* ---------- Pay now: compact list (adds the pre-order to the cart) ---------- */}
      <section className="container pb-16" aria-labelledby="pay-now-h">
        <div className="mx-auto max-w-3xl">
          <p className="eyebrow text-center">Prefer to pay now?</p>
          <h2 id="pay-now-h" className="section-title mt-1 text-center">Pre-order with payment</h2>
          <p className="mt-2 text-center text-muted">Add a pre-order to your cart and check out now. We ship it the day it arrives.</p>
          <ul className="card mt-6 divide-y divide-ink/10 px-5 sm:px-6">
            {list.map((b) => <li key={b.id}><PreorderForm book={b} /></li>)}
          </ul>
        </div>
      </section>
    </>
  );
}
