import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { UserError } from "./auth";

/** Where admin-uploaded images live. In Coolify, mount persistent storage at this path. */
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
export const UPLOAD_NAME = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** If `value` is a data: URL (from the admin image picker), saves it as a file and returns its public URL. */
export async function storeImage(value: string | undefined | null): Promise<string | undefined | null> {
  if (!value || !value.startsWith("data:")) return value;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!m) throw new UserError("Please upload a JPG, PNG or WebP image.");
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > 5 * 1024 * 1024) throw new UserError("Image is too large (max 5 MB).");
  const name = `${crypto.randomBytes(16).toString("hex")}.${EXT[m[1]]}`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), bytes);
  return `/uploads/${name}`;
}
