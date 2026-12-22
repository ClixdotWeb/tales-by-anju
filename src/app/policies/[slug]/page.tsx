import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/ui";
import { policies, site } from "@/lib/site";
import { getSnapshot } from "@/lib/server/data";
import { shippingRateLines } from "@/lib/shop";
import { formatPrice } from "@/lib/currency";

type Props = { params: Promise<{ slug: string }> };

// Template policy copy: have it reviewed by a legal professional before launch.
const CONTENT: Record<string, { h: string; p?: string[]; ul?: string[] }[]> = {
  shipping: [
    { h: "Processing time", p: ["In-stock orders are packed and dispatched within 1–2 business days. Pre-orders ship on the book's release day. eBooks are emailed straight away."] },
    { h: "Rates & delivery times", ul: ["$RATES"] },
    { h: "Tracking", p: ["You'll get a tracking link by email and WhatsApp as soon as your parcel leaves our store."] },
    { h: "Customs & duties", p: ["International orders may be charged import duties by the destination country. These are paid by the customer."] },
  ],
  returns: [
    { h: "Damaged or incorrect items", p: ["If your book arrives damaged, misprinted or isn't what you ordered, contact us within 7 days of delivery with a photo. We'll send a replacement or give you a full refund, and cover the return postage."] },
    { h: "Change of mind", p: ["Unopened, unread books can be returned within 14 days of delivery. Return postage is paid by the customer. Signed copies, eBooks and pre-orders that have shipped can't be returned for change of mind."] },
    { h: "Refunds", p: ["Refunds go back to your original payment method within 5–7 business days after we receive the return."] },
  ],
  privacy: [
    { h: "What we collect", p: ["Your name, contact details, shipping address and order history, so we can fulfil and support your orders."] },
    { h: "Cookies & local storage", p: ["We use essential browser storage to remember your cart, wishlist, currency and preferences. We don't sell your data."] },
    { h: "Payments", p: ["Payments are handled by our payment partners (for example Razorpay or Stripe). We never see or store your full card details."] },
    { h: "Your rights", p: [`You can ask to see, correct or delete your data at any time by emailing ${site.email}.`] },
  ],
  // TODO(legal review): template text. Confirm the cancellation window and refund timing with the owner and a lawyer.
  cancellation: [
    { h: "Before your order ships", p: ["You can cancel any order that hasn't been packed or shipped yet. Email us or message us on WhatsApp with your order number and we'll cancel it and confirm by email."] },
    { h: "After your order ships", p: ["Once an order has shipped it can't be cancelled. You can return it instead under our Returns & Refunds policy."] },
    { h: "Pre-orders", p: ["Pre-orders can be cancelled at any time before they ship, including when a release date moves."] },
    { h: "Refunds for cancelled orders", p: ["If you've already paid, the full amount goes back to your original payment method within 5–7 business days of the cancellation."] },
    { h: "Cancellations by us", p: ["We may cancel an order if a book is unavailable or was listed at the wrong price. We'll tell you straight away and refund anything you've paid."] },
  ],
  terms: [
    { h: "Using this site", p: ["By placing an order you agree to these terms. Prices are shown in the shop's currency, next to every price. If the secure payment page offers your own currency, it shows the exact amount before you pay."] },
    { h: "Orders", p: ["We may cancel an order if an item is unavailable or the price was listed incorrectly. If so, we refund you in full."] },
    { h: "Pre-orders", p: ["Release dates are set by publishers and can change. We'll let you know about any delay, and you can cancel for a full refund before your order ships."] },
    { h: "Contact", p: [`Questions? Email ${site.email} or call ${site.phone}.`] },
  ],
};

// Rendered per request like every page, so the header, cart and search get live data.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: policies.find((x) => x.slug === slug)?.title ?? "Policy" };
}

export default async function PolicyPage({ params }: Props) {
  const { slug } = await params;
  const policy = policies.find((p) => p.slug === slug);
  const content = CONTENT[slug];
  if (!policy || !content) notFound();
  // Shipping rates come from the live settings, in the shop currency.
  const rates = shippingRateLines((await getSnapshot()).shipping, (n) => formatPrice(n));
  return (
    <>
      <PageHero title={policy.title} eyebrow="Help & policies" crumbs={[{ label: policy.title }]}>
        {`Last updated: ${new Date(`${policy.updated}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`}
      </PageHero>
      <article className="container max-w-3xl py-12">
        <div className="prose-tba">
          {content.map((s) => (
            <section key={s.h}>
              <h2>{s.h}</h2>
              {s.p?.map((t) => <p key={t}>{t}</p>)}
              {s.ul && <ul>{(s.ul[0] === "$RATES" ? rates : s.ul).map((t) => <li key={t}>{t}</li>)}</ul>}
            </section>
          ))}
        </div>
      </article>
    </>
  );
}
