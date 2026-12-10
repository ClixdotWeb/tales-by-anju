import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { UserError } from "./auth";

/** Where admin-uploaded images live when Cloudinary is not configured (with Cloudinary set they go there instead). In Coolify, mount persistent storage at this path. */
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
export const UPLOAD_NAME = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Signed upload to Cloudinary (no SDK). Returns the permanent https URL, which is what we store. */
async function uploadToCloudinary(bytes: Buffer, mime: string, id: string): Promise<string> {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  const timestamp = Math.floor(Date.now() / 1000);
  const params: Record<string, string | number> = { public_id: `talesbyanju/uploads/${id}`, timestamp };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));
  form.set("api_key", key!);
  form.set("signature", crypto.createHash("sha1").update(toSign + secret).digest("hex"));
  form.set("file", new Blob([new Uint8Array(bytes)], { type: mime }), `${id}.${EXT[mime]}`);
  let res: Response;
  try { res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: "POST", body: form }); }
  catch { throw new UserError("Could not reach the image service. Please try again."); }
  const body = (await res.json().catch(() => null)) as { secure_url?: string; error?: { message?: string } } | null;
  if (!res.ok || !body?.secure_url) { console.error("[cloudinary] upload failed:", body?.error?.message ?? res.statusText); throw new UserError("Could not save the image. Please try again."); }
  return body.secure_url;
}

/* ---------------- Deleting ---------------- */

/**
 * Only images uploaded through the admin are ever deleted: Cloudinary assets under talesbyanju/uploads/
 * and local files in UPLOAD_DIR. Site images from public/ (covers, gallery, logo) belong to the code
 * and are kept in sync by scripts/upload-to-cloudinary.mjs --prune instead.
 */
const CLOUD_UPLOAD = /^https:\/\/res\.cloudinary\.com\/([^/]+)\/image\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?(talesbyanju\/uploads\/[a-f0-9]{32})\.[a-z0-9]+$/i;

/** The admin-upload this URL points at, or null if it isn't one we own. */
export function ownedUpload(url: string | undefined | null): { kind: "cloudinary"; publicId: string } | { kind: "local"; name: string } | null {
  if (!url) return null;
  const c = CLOUD_UPLOAD.exec(url);
  if (c && c[1] === process.env.CLOUDINARY_CLOUD_NAME) return { kind: "cloudinary", publicId: c[2] };
  const name = url.startsWith("/uploads/") ? url.slice("/uploads/".length) : "";
  if (UPLOAD_NAME.test(name)) return { kind: "local", name };
  return null;
}

async function destroyOnCloudinary(publicId: string) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) throw new Error("Cloudinary is not configured");
  const timestamp = Math.floor(Date.now() / 1000);
  const params: Record<string, string | number> = { invalidate: "true", public_id: publicId, timestamp };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));
  form.set("api_key", key);
  form.set("signature", crypto.createHash("sha1").update(toSign + secret).digest("hex"));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/destroy`, { method: "POST", body: form });
  const body = (await res.json().catch(() => null)) as { result?: string; error?: { message?: string } } | null;
  // "not found" means it's already gone, which is what we wanted.
  if (!res.ok || (body?.result !== "ok" && body?.result !== "not found")) throw new Error(body?.error?.message ?? body?.result ?? res.statusText);
}

/** Deletes an admin-uploaded image (Cloudinary or local). Never throws: a failed delete is only logged. */
export async function deleteImage(url: string | undefined | null): Promise<boolean> {
  const owned = ownedUpload(url);
  if (!owned) return false;
  try {
    if (owned.kind === "cloudinary") await destroyOnCloudinary(owned.publicId);
    else await fs.unlink(path.join(UPLOAD_DIR, owned.name)).catch((e) => { if (e.code !== "ENOENT") throw e; });
    console.log(`[images] deleted ${owned.kind === "cloudinary" ? owned.publicId : owned.name}`);
    return true;
  } catch (e) {
    console.error(`[images] could not delete ${url}:`, (e as Error).message);
    return false;
  }
}

/** If `value` is a data: URL (from the admin image picker), saves it as a file and returns its public URL. */
export async function storeImage(value: string | undefined | null): Promise<string | undefined | null> {
  if (!value || !value.startsWith("data:")) return value;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!m) throw new UserError("Please upload a JPG, PNG or WebP image.");
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > 5 * 1024 * 1024) throw new UserError("Image is too large (max 5 MB).");
  const id = crypto.randomBytes(16).toString("hex");
  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) return uploadToCloudinary(bytes, m[1], id);
  const name = `${id}.${EXT[m[1]]}`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), bytes);
  return `/uploads/${name}`;
}
