/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Admin image uploads go through server actions.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  images: {
    // Placeholder art is SVG. Remove these two lines once real JPG/WebP covers are added.
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    formats: ["image/avif", "image/webp"],
    qualities: [75, 90],
  },
};
export default nextConfig;
