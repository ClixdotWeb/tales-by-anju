import type { Metadata, Viewport } from "next";
import { Playfair_Display, Montserrat } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";
import AnnouncementBar from "@/components/AnnouncementBar";
import HideOnAdmin from "@/components/HideOnAdmin";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { site, whatsappLink } from "@/lib/site";
import { siteNoindex } from "@/lib/noindex";
import { DataProvider } from "@/lib/data";
import { getSnapshot } from "@/lib/server/data";
import { getCurrentUser } from "@/lib/server/auth";
import { jsonLd } from "@/lib/jsonld";

// Pages read live data (books, prices, stock) from the database on each request.
export const dynamic = "force-dynamic";

const serif = Playfair_Display({ subsets: ["latin"], variable: "--font-serif", display: "swap" });
const sans = Montserrat({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const generateMetadata = (): Metadata => ({
  // Staging (SITE_NOINDEX=true): no page may be indexed.
  ...(siteNoindex() ? { robots: { index: false, follow: false } } : {}),
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: Malayalam & English Books Online`, template: `%s | ${site.name}` },
  description: "Tales by Anju is an independent online bookshop for Malayalam and English books, with author-signed copies, pre-orders and worldwide delivery.",
  keywords: ["Malayalam books", "buy Malayalam books online", "English books", "Kerala bookshop", "signed copies", "Tales by Anju"],
  icons: { icon: [{ url: "/favicon-32.png", sizes: "32x32", type: "image/png" }, { url: "/icon-512.png", sizes: "512x512", type: "image/png" }], apple: "/apple-icon.png" },
  openGraph: {
    type: "website",
    siteName: site.name,
    title: site.name,
    description: site.tagline,
    // PNG: Facebook, WhatsApp, X and LinkedIn don't show SVG share images.
    images: [{ url: "/og.png", width: 1200, height: 630, alt: site.name, type: "image/png" }],
  },
  twitter: { card: "summary_large_image", title: site.name, description: site.tagline, images: ["/og.png"] },
});

export const viewport: Viewport = { themeColor: "#FBF3EA", width: "device-width", initialScale: 1 };

const orgLd = {
  "@context": "https://schema.org",
  "@type": "BookStore",
  name: site.name,
  url: site.url,
  slogan: site.tagline,
  email: site.email,
  telephone: site.phone,
  address: { "@type": "PostalAddress", streetAddress: "MG Road", addressLocality: "Kochi", addressRegion: "Kerala", postalCode: "682016", addressCountry: "IN" },
  potentialAction: { "@type": "SearchAction", target: `${site.url}/search?q={query}`, "query-input": "required name=query" },
};

/** Shown on every page while the database can't be reached in production (no catalogue, no checkout). */
function Maintenance({ className }: { className: string }) {
  return (
    <html lang="en" className={className}>
      <head><meta name="robots" content="noindex" /></head>
      <body>
        <main className="grid min-h-screen place-items-center bg-page px-6 text-center">
          <div className="max-w-md">
            <p className="font-serif text-4xl font-bold">Tales by Anju</p>
            <h1 className="mt-6 text-2xl font-bold">We&apos;ll be back shortly</h1>
            <p className="mt-3 text-muted">The shop is having a short break for maintenance. Please try again in a few minutes.</p>
            <p className="mt-6 text-sm">Need us now? <a className="font-semibold underline" href={`mailto:${site.email}`}>{site.email}</a> · <a className="font-semibold underline" href={whatsappLink("Hi Tales by Anju!")}>WhatsApp</a></p>
          </div>
        </main>
      </body>
    </html>
  );
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [snapshot, me] = await Promise.all([getSnapshot(), getCurrentUser()]);
  const user = me ? { name: me.name, email: me.email, role: me.role, verified: me.verified, ...(me.role === "admin" ? { twoFactor: me.twoFactor } : {}) } : null;
  if (snapshot.maintenance) return <Maintenance className={`${serif.variable} ${sans.variable}`} />;
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Malayalam:wght@400;600;700&display=swap" />
      </head>
      <body>
        <a href="#main" className="sr-only z-[100] rounded-full bg-ink px-4 py-2 text-cream focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
          Skip to content
        </a>
        <DataProvider initial={{ ...snapshot, user }}>
          <Providers>
            <HideOnAdmin>
              <AnnouncementBar />
              <Header />
            </HideOnAdmin>
            <main id="main" tabIndex={-1} className="min-h-[60vh] focus:outline-none">{children}</main>
            <HideOnAdmin>
              <Footer />
            </HideOnAdmin>
          </Providers>
        </DataProvider>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(orgLd) }} />
      </body>
    </html>
  );
}
