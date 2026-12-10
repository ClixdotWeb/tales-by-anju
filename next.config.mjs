const isDev = process.env.NODE_ENV !== "production";

/**
 * Where the browser may load things from. Anything not listed here is blocked.
 * 'unsafe-inline' scripts are needed by Next.js's own inline bootstrap code; moving to nonces needs a middleware.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://checkout.razorpay.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://res.cloudinary.com https://*.razorpay.com",
  "media-src 'self' https://res.cloudinary.com",
  "connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com https://*.razorpay.com https://lumberjack.razorpay.com",
  "frame-src https://api.razorpay.com https://checkout.razorpay.com https://maps.google.com https://www.google.com",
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
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://checkout.razorpay.com\" \"https://api.razorpay.com\")" },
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
