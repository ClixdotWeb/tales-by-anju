import Link from "next/link";
import { FooterCategoryLinks } from "./CategoryLists";
import { nav, policies, sellerDetails, site, whatsappLink } from "@/lib/site";
import { Logo } from "./Logo";
import NewsletterForm from "./Newsletter";
import { Facebook, Instagram, Mail, Phone, WhatsApp, Youtube } from "./Icons";

export default function Footer() {
  const seller = sellerDetails();
  const h = "mb-4 font-serif text-lg font-semibold text-cream";
  const a = "text-sm text-cream/70 transition hover:text-gold-light";
  return (
    <footer className="mt-10 bg-ink text-cream">
      <div className="container grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.3fr]">
        <div>
          <Logo light imgClassName="!h-20" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/70">
            An independent bookshop from Kochi for Malayalam and English readers everywhere. We pick every book by hand and pack it with care.
          </p>
          <div className="mt-5 flex gap-2">
            {[
              { href: site.social.instagram, label: "Instagram", Icon: Instagram },
              { href: site.social.facebook, label: "Facebook", Icon: Facebook },
              { href: site.social.youtube, label: "YouTube", Icon: Youtube },
            ].map(({ href, label, Icon }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Tales by Anju on ${label}`} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 transition hover:bg-gold hover:text-ink">
                <Icon size={18} />
              </a>
            ))}
          </div>
        </div>
        <nav aria-label="Quick links">
          <h2 className={h}>Quick links</h2>
          <ul className="space-y-2">
            {nav.slice(1).map((n) => <li key={n.href}><Link href={n.href} className={a}>{n.label}</Link></li>)}
            <li><Link href="/account" className={a}>My account</Link></li>
          </ul>
        </nav>
        <nav aria-label="Categories">
          <h2 className={h}>Categories</h2>
          <ul className="space-y-2">
            <FooterCategoryLinks className={a} />
          </ul>
        </nav>
        <div>
          <h2 className={h}>Help</h2>
          <ul className="space-y-2">
            <li><Link href="/faq" className={a}>FAQ</Link></li>
            {policies.map((p) => <li key={p.slug}><Link href={`/policies/${p.slug}`} className={a}>{p.title}</Link></li>)}
          </ul>
          <ul className="mt-5 space-y-2">
            <li><a href={`mailto:${site.email}`} className={`${a} inline-flex items-center gap-2`}><Mail size={16} /> {site.email}</a></li>
            <li><a href={`tel:${site.phone.replace(/\s/g, "")}`} className={`${a} inline-flex items-center gap-2`}><Phone size={16} /> {site.phone}</a></li>
            <li><a href={whatsappLink("Hi Tales by Anju!")} target="_blank" rel="noopener noreferrer" className={`${a} inline-flex items-center gap-2`}><WhatsApp size={16} /> WhatsApp us</a></li>
          </ul>
        </div>
        <div>
          <h2 className={h}>Join our reading circle</h2>
          <p className="mb-4 text-sm text-cream/70">New arrivals, pre-order alerts and the occasional poem, once a fortnight.</p>
          <NewsletterForm dark />
          <a
            href={site.social.whatsappGroup}
            target="_blank"
            rel="noopener noreferrer"
            className="btn mt-4 w-full border border-[#25D366]/60 text-cream hover:bg-[#1F7A4D] hover:border-[#1F7A4D]"
          >
            <WhatsApp size={18} /> Join our WhatsApp group
          </a>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container flex flex-col items-center justify-between gap-4 pb-24 pt-6 md:flex-row md:pb-6 md:!pr-24">
          <div className="text-center text-xs text-cream/60 md:text-left">
            <p>© {new Date().getFullYear()} {site.legalName || "Tales by Anju"}. All rights reserved.</p>
            {seller.length > 0 && (
              <dl className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-0.5 md:justify-start" aria-label="Seller details">
                {seller.map(([k, v]) => <div key={k} className="flex gap-1"><dt>{k}:</dt><dd className="[overflow-wrap:anywhere]">{v}</dd></div>)}
              </dl>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
