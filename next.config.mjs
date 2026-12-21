// Pages get a per-request nonce CSP from src/middleware.ts (see src/lib/csp.ts). Everything else (API routes, files)
// gets this locked-down policy: nothing may run or frame it.
const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

const securityHeaders = [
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
    return [
      { source: "/:path*", headers: securityHeaders },
      // Not on invoice PDFs: browsers' built-in PDF viewers can be blocked by default-src 'none'.
      { source: "/api/:path((?!invoices/).*)", headers: [{ key: "Content-Security-Policy", value: API_CSP }] },
    ];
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
