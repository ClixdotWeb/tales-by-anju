/**
 * Cloudinary delivery. Files in public/ were uploaded by scripts/upload-to-cloudinary.mjs:
 *   /covers/x.jpg  ->  talesbyanju/covers/x__jpg
 * The cloud name is not a secret, so it is exposed as NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME.
 * When it is not set, everything falls back to the local files in public/.
 */
const CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const MIGRATED = /^\/(?!uploads\/).+\.(jpe?g|png|webp|webm|mp4)$/i;
const NOT_MIGRATED = new Set(["/favicon-32.png", "/apple-icon.png", "/icon-512.png"]);

/** Public id Cloudinary uses for a path from public/. */
export const cloudinaryId = (src: string) => "talesbyanju" + src.replace(/\.([a-z0-9]+)$/i, "__$1").toLowerCase();

/** Cloudinary URL for a local path, or the path itself if it was not migrated (or no cloud is set). */
export function cdn(src: string, opts: { w?: number; q?: string; video?: boolean } = {}): string {
  if (!CLOUD || !MIGRATED.test(src) || NOT_MIGRATED.has(src)) return src;
  const isVideo = /\.(webm|mp4)$/i.test(src) || opts.video;
  const t = isVideo ? "" : [`f_auto`, `q_${opts.q ?? "auto"}`, opts.w ? `w_${opts.w}` : "", opts.w ? "c_limit" : ""].filter(Boolean).join(",") + "/";
  const ext = isVideo ? src.match(/\.([a-z0-9]+)$/i)![1].toLowerCase() : "";
  return `https://res.cloudinary.com/${CLOUD}/${isVideo ? "video" : "image"}/upload/${t}${cloudinaryId(src)}${isVideo ? "." + ext : ""}`;
}

/** Adds resize/format options to a Cloudinary URL that already exists (for example an admin upload). */
export function cloudinaryResize(url: string, w: number, q: string | number = "auto"): string {
  return url.replace("/image/upload/", `/image/upload/f_auto,q_${q},w_${w},c_limit/`);
}
