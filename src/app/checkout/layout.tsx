import type { Metadata } from "next";
import Link from "next/link";
import { checkoutEnabled } from "@/lib/payment";
import { site, whatsappLink } from "@/lib/site";
import { Mail, WhatsApp } from "@/components/Icons";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
// CHECKOUT_ENABLED is read per request, so switching it in Coolify needs only a restart, not a rebuild.
export const dynamic = "force-dynamic";

/** Until a payment gateway is connected, online checkout is off and customers order by WhatsApp or email. */
export default function L({ children }: { children: React.ReactNode }) {
  if (checkoutEnabled()) return children;
  return (
    <div className="container py-16">
      <div className="card mx-auto max-w-xl px-6 py-12 text-center">
        <h1 className="text-3xl font-bold">Online payment coming soon</h1>
        <p className="mt-3 text-muted">
          We&apos;re setting up secure online payments. Until then, please send us your order on WhatsApp or by email and we&apos;ll
          confirm the price, shipping and how to pay.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <a href={whatsappLink("Hi Tales by Anju! I'd like to order:")} target="_blank" rel="noopener noreferrer" className="btn-gold">
            <WhatsApp size={18} /> Order on WhatsApp
          </a>
          <a href={`mailto:${site.email}?subject=${encodeURIComponent("Book order")}`} className="btn-ghost">
            <Mail size={18} /> Email {site.email}
          </a>
        </div>
        <Link href="/cart" className="mt-6 inline-block text-sm font-semibold underline">Back to cart</Link>
      </div>
    </div>
  );
}
