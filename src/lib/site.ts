export const site = {
  name: "Tales by Anju",
  tagline: "Stories worth turning pages for.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  email: "Talesbyanju23@gmail.com",
  phone: "+44 7341 818943",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "447341818943",
  address: "Tales by Anju, MG Road, Kochi, Kerala 682016, India",
  /*
   * Seller details shown in the footer and on the contact page. Every empty field is hidden.
   * TODO(owner): fill these in once the business registration and market are decided. In India the Consumer
   * Protection (E-Commerce) Rules 2020 require the legal name, registered address, and a grievance officer's name
   * and contact; add the GSTIN once registered for GST.
   */
  legalName: "",
  gstin: "",
  registeredAddress: "",
  grievanceOfficer: { name: "", email: "", phone: "" },
  social: {
    instagram: "https://www.instagram.com/tales_by_anju/",
    // Community group invite (joining only, cannot carry a pre-filled message, so orders and chat use wa.me below).
    whatsappGroup: "https://chat.whatsapp.com/GuxjzcTog027DPMRts1rKz",
    facebook: "https://facebook.com/",
    youtube: "https://youtube.com/",
  },
  // Shop location (54°57'00.1"N 1°36'58.3"W)
  mapUrl: "https://www.google.com/maps/place/54.9500198,-1.6162009/@54.9500198,-1.6187758,17z",
  mapEmbed: "https://maps.google.com/maps?q=54.9500198,-1.6162009&z=16&output=embed",
  freeShippingThreshold: 999, // INR
};

export const nav = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/shop", label: "Shop" },
  { href: "/categories", label: "Categories" },
  { href: "/pre-order", label: "Pre Order" },
  { href: "/gallery", label: "Gallery" },
  { href: "/contact", label: "Contact" },
];

/** Policy pages. `updated` (YYYY-MM-DD) is shown as "Last updated": change it whenever that page's text changes. */
export const policies = [
  { slug: "shipping", title: "Shipping Policy", updated: "2026-12-01" },
  { slug: "returns", title: "Returns & Refunds", updated: "2026-12-01" },
  { slug: "cancellation", title: "Cancellation Policy", updated: "2026-12-21" },
  { slug: "privacy", title: "Privacy Policy", updated: "2026-12-01" },
  { slug: "terms", title: "Terms of Service", updated: "2026-12-01" },
];

/** Seller details that have a value, as [label, value] pairs, for the footer and contact page. */
export function sellerDetails(): [string, string][] {
  const g = site.grievanceOfficer;
  const officer = [g.name, g.email, g.phone].filter(Boolean).join(", ");
  return ([
    ["Legal name", site.legalName],
    ["Registered address", site.registeredAddress],
    ["GSTIN", site.gstin],
    ["Grievance officer", officer],
  ] as [string, string][]).filter(([, v]) => v.trim());
}

export function whatsappLink(text: string) {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
}
