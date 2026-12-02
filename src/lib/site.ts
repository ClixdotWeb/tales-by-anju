export const site = {
  name: "Tales by Anju",
  tagline: "Stories worth turning pages for.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  email: "hello@talesbyanju.example",
  phone: "+91 90000 00000",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919000000000",
  address: "Tales by Anju, MG Road, Kochi, Kerala 682016, India",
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

export const policies = [
  { slug: "shipping", title: "Shipping Policy" },
  { slug: "returns", title: "Returns & Refunds" },
  { slug: "privacy", title: "Privacy Policy" },
  { slug: "terms", title: "Terms of Service" },
];

export function whatsappLink(text: string) {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
}
