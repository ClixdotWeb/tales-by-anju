const isDev = process.env.NODE_ENV !== "production";

/**
 * Where the browser may load things from. Anything not listed here is blocked.
 * 'unsafe-inline' scripts are needed by Next.js's own inline bootstrap code; moving to nonces needs a middleware.
 */
// Analytics hosts are allowed only when their ids are set at build time (they load only after cookie consent).
const ga = process.env.NEXT_PUBLIC_GA_ID ? { script: " https://www.googletagmanager.com", connect: " https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com", img: " https://www.google-analytics.com https://www.googletagmanager.com" } : { script: "", connect: "", img: "" };
// Cloudflare Turnstile (bot check on forms), only when its site key is set at build time.
const turnstile = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? " https://challenges.cloudflare.com" : "";
const meta = process.env.NEXT_PUBLIC_META_PIXEL_ID ? { script: " https://connect.facebook.net", connect: " https://www.facebook.com https://connect.facebook.net", img: " https://www.facebook.com" } : { script: "", connect: "", img: "" };

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${ga.script}${meta.script}${turnstile}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  `img-src 'self' data: blob: https://res.cloudinary.com${ga.img}${meta.img}`,
  "media-src 'self' https://res.cloudinary.com",
  `connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com${ga.connect}${meta.connect}${turnstile}`,
  `frame-src https://maps.google.com https://www.google.com${turnstile}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Self-contained server for the Docker image (the Dockerfile sets BUILD_STANDALONE=1; Linux only, Windows can't create its symlinks).
  ...(process.env.BUILD_STANDALONE === "1" ? { output: "standalone" } : {}),
  // Admin image uploads go through server actions.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    // Placeholder art is SVG. Remove these two lines once real JPG/WebP covers are added.
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    // Images are served by Cloudinary through this loader (it falls back to local files without a cloud name).
    loader: "custom",
    loaderFile: "./src/lib/imageLoader.ts",
  },
};
export default nextConfig;
