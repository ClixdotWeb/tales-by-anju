import { cdn, cloudinaryResize } from "./cdn";

/**
 * Global next/image loader (see next.config.mjs). Cloudinary resizes and picks the format,
 * so images no longer go through the Next.js optimiser on our server.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  if (/^https:\/\/res\.cloudinary\.com\/.+\/image\/upload\//.test(src)) return cloudinaryResize(src, width, quality ?? "auto");
  if (src.startsWith("/")) return cdn(src, { w: width, q: quality ? String(quality) : "auto" });
  return src;
}
