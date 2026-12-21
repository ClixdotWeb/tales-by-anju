import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import ContactForm from "@/components/ContactForm";
import { sellerDetails, site, whatsappLink } from "@/lib/site";
import { Mail, Phone, Pin, WhatsApp } from "@/components/Icons";

export const metadata: Metadata = { title: "Contact", description: "Get in touch with Tales by Anju by email, phone or WhatsApp, or visit our bookshop in Kochi." };

export default function ContactPage() {
  const items = [
    { Icon: Mail, l: "Email", v: site.email, href: `mailto:${site.email}` },
    { Icon: Phone, l: "Phone", v: site.phone, href: `tel:${site.phone.replace(/\s/g, "")}` },
    { Icon: WhatsApp, l: "WhatsApp", v: "Chat with us", href: whatsappLink("Hi Tales by Anju!") },
    { Icon: WhatsApp, l: "WhatsApp group", v: "Join our readers' community", href: site.social.whatsappGroup },
    { Icon: Pin, l: "Visit", v: site.address, href: site.mapUrl },
  ];
  return (
    <>
      <PageHero title="Contact us" eyebrow="We'd love to hear from you" crumbs={[{ label: "Contact" }]}>
        Questions about an order, a book request or a bulk order for your book club? We reply within one working day.
      </PageHero>
      <section className="section container grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.2fr]">
        <div className="min-w-0 space-y-4">
          {items.map(({ Icon, l, v, href }) => (
            <a key={l} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="card flex min-w-0 items-center gap-4 p-4 transition sm:p-5 hover:-translate-y-0.5 hover:shadow-soft">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gold/20 text-gold-dark"><Icon size={22} /></span>
              <span className="min-w-0"><span className="block text-xs uppercase tracking-wider text-muted">{l}</span><span className="block break-words font-semibold [overflow-wrap:anywhere]">{v}</span></span>
            </a>
          ))}
          <div className="card overflow-hidden">
            <iframe
              title="Map showing the location of Tales by Anju"
              src={site.mapEmbed}
              className="h-64 w-full border-0"
              loading="lazy"
            />
          </div>
          <p className="text-sm text-muted">Store hours: Monday to Saturday, 10am to 7pm IST.</p>
          {sellerDetails().length > 0 && (
            <section className="card p-5" aria-labelledby="seller-h">
              <h2 id="seller-h" className="text-lg font-bold">Business details</h2>
              <dl className="mt-3 space-y-2 text-sm">
                {sellerDetails().map(([k, v]) => (
                  <div key={k}><dt className="text-xs uppercase tracking-wider text-muted">{k}</dt><dd className="font-semibold [overflow-wrap:anywhere]">{v}</dd></div>
                ))}
              </dl>
            </section>
          )}
        </div>
        <ContactForm />
      </section>
    </>
  );
}
