import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/ui";
import { getSnapshot } from "@/lib/server/data";
import { SHIPPING_ZONES, ZONE_NAMES, normalizeShipping, returnWindowDays } from "@/lib/shop";
import { formatPrice } from "@/lib/currency";
import { site, whatsappLink } from "@/lib/site";
import { jsonLd } from "@/lib/jsonld";

export const metadata: Metadata = { title: "FAQ", description: "Shipping times, returns, payment methods and order tracking at Tales by Anju." };
export const dynamic = "force-dynamic";

// TODO(owner): review all wording below before launch; shipping rates and the return window come from the live settings.
export default async function FaqPage() {
  const snap = await getSnapshot();
  const rates = normalizeShipping(snap.shipping);
  const days = returnWindowDays();
  const qa: { q: string; a: React.ReactNode; text: string }[] = [
    {
      q: "How long does delivery take, and what does it cost?",
      text: SHIPPING_ZONES.map((z) => `${ZONE_NAMES[z]}: ${rates[z].std.eta}`).join("; "),
      a: (
        <ul>
          {SHIPPING_ZONES.map((z) => (
            <li key={z}>
              <strong>{ZONE_NAMES[z]}</strong>: standard {rates[z].std.eta}, from {formatPrice(rates[z].std.base)}
              {rates[z].std.freeOver !== null && <> (free over {formatPrice(rates[z].std.freeOver)})</>}
              {rates[z].exp && <>; express {rates[z].exp.eta}, from {formatPrice(rates[z].exp.base)}</>}.
            </li>
          ))}
          <li>Prices are for a parcel up to 500 g; heavier parcels cost a little more. Checkout shows the exact amount before you pay.</li>
          <li>In-stock orders are packed within 1–2 business days. Pre-orders ship on release day.</li>
        </ul>
      ),
    },
    {
      q: "Will I have to pay customs or import duties?",
      text: "International orders may be charged duties or import VAT by the destination country, paid by the customer.",
      a: <p>Orders sent outside the shop&apos;s country may be charged import duties or VAT by your country&apos;s customs. These are set and collected by them and paid by the customer on delivery.</p>,
    },
    {
      q: "Which payment methods do you accept?",
      text: "Cards (Visa, Mastercard, American Express), Apple Pay, Google Pay and other local methods through Stripe.",
      a: <p>We take cards (Visa, Mastercard, American Express), Apple Pay, Google Pay and other methods popular in your country, through Stripe&apos;s secure payment page. You may be offered your own currency. We never see or store your card details.</p>,
    },
    {
      q: "How do I track my order?",
      text: "When your order ships you get an email with the carrier and a tracking link; it is also under My account → Orders.",
      a: <p>As soon as your parcel leaves us you get an email with the carrier, tracking number and a tracking link. You&apos;ll also find it under <Link href="/account">My account</Link> → Orders.</p>,
    },
    {
      q: "Can I cancel my order?",
      text: "Yes, until it is packed, from My account; paid orders are refunded in full.",
      a: <p>Yes, until we pack it: open <Link href="/account">My account</Link> → Orders and press &quot;Cancel order&quot;. If you&apos;ve paid, the full amount goes back to your card. See the <Link href="/policies/cancellation">cancellation policy</Link>.</p>,
    },
    {
      q: "How do returns work?",
      text: `Request a return within ${days} days of delivery from My account, with photos if something is damaged.`,
      a: <p>Request a return within <strong>{days} days of delivery</strong> from <Link href="/account">My account</Link> → Orders, with a few photos if a book arrived damaged. Once the books are back with us and checked, we refund you to your original payment method. Details in our <Link href="/policies/returns">returns policy</Link>.</p>,
    },
    {
      q: "I have another question",
      text: `Email ${site.email} or message us on WhatsApp.`,
      a: <p>Email <a href={`mailto:${site.email}`}>{site.email}</a> or <a href={whatsappLink("Hi Tales by Anju!")} target="_blank" rel="noopener noreferrer">message us on WhatsApp</a>. We reply within one working day.</p>,
    },
  ];
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.text } })) };
  return (
    <>
      <PageHero title="Frequently asked questions" eyebrow="Help" crumbs={[{ label: "FAQ" }]}>Shipping, payments, tracking and returns.</PageHero>
      <article className="container max-w-3xl py-12">
        <div className="prose-tba">
          {qa.map((x) => (
            <section key={x.q}>
              <h2>{x.q}</h2>
              {x.a}
            </section>
          ))}
        </div>
      </article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqLd) }} />
    </>
  );
}
