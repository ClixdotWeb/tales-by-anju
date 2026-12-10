/**
 * Uploads everything in public/ (images and the tutorial video) to Cloudinary, keeping each path.
 *   /covers/x.jpg  ->  talesbyanju/covers/x__jpg   (the extension is kept in the id so x.jpg and x.webp never clash)
 * Run:  node --env-file=.env.local scripts/upload-to-cloudinary.mjs [--dry] [--prune]
 *   --prune  also deletes Cloudinary copies of files that are no longer in public/
 *            (admin uploads under talesbyanju/uploads/ are never touched; the app deletes those itself).
 *   --dry    only lists what would be uploaded or deleted.
 * SVG placeholders, favicons and app icons stay in the app and are skipped.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
if (!cloud || !key || !secret) { console.error("Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in .env.local"); process.exit(1); }
const dry = process.argv.includes("--dry");
const prune = process.argv.includes("--prune");
const idFor = (rel) => "talesbyanju" + rel.replace(/\.([a-z0-9]+)$/i, "__$1").toLowerCase();
const expected = { image: new Set(), video: new Set() };
const PUBLIC = path.resolve("public");
const SKIP = new Set(["favicon-32.png", "apple-icon.png", "icon-512.png"]);
const KIND = { ".jpg": "image", ".jpeg": "image", ".png": "image", ".webp": "image", ".webm": "video", ".mp4": "video" };

async function* walk(dir) {
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else yield p;
  }
}

async function upload(file, rel, kind) {
  const publicId = idFor(rel);
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { overwrite: "true", public_id: publicId, timestamp };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const signature = crypto.createHash("sha1").update(toSign + secret).digest("hex");
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));
  form.set("api_key", key);
  form.set("signature", signature);
  form.set("file", new Blob([await fs.readFile(file)]), path.basename(file));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/${kind}/upload`, { method: "POST", body: form });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message || res.statusText);
  return publicId;
}

let ok = 0, fail = 0, skipped = 0;
for await (const file of walk(PUBLIC)) {
  const rel = "/" + path.relative(PUBLIC, file).split(path.sep).join("/");
  const kind = KIND[path.extname(file).toLowerCase()];
  if (!kind || SKIP.has(path.basename(file)) && !rel.includes("/", 1)) { skipped++; continue; }
  expected[kind].add(idFor(rel));
  if (dry) { console.log("would upload", rel); continue; }
  try { await upload(file, rel, kind); ok++; if (ok % 20 === 0) console.log(`${ok} uploaded...`); }
  catch (e) { fail++; console.error(`FAILED ${rel}: ${e.message}`); }
}
console.log(`\nDone. uploaded ${ok}, failed ${fail}, skipped ${skipped}`);

/* ---------- --prune: delete Cloudinary copies of files removed from public/ ---------- */
let removed = 0;
if (prune) {
  if (fail) { console.error("Not pruning because some uploads failed."); process.exit(1); }
  const auth = "Basic " + Buffer.from(`${key}:${secret}`).toString("base64");
  for (const kind of ["image", "video"]) {
    const stale = [];
    let cursor;
    do {
      const q = new URLSearchParams({ prefix: "talesbyanju/", max_results: "500", ...(cursor ? { next_cursor: cursor } : {}) });
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/resources/${kind}/upload?${q}`, { headers: { Authorization: auth } });
      const body = await res.json();
      if (!res.ok) { console.error(`Could not list ${kind}s: ${body?.error?.message || res.statusText}`); process.exit(1); }
      for (const r of body.resources) if (!r.public_id.startsWith("talesbyanju/uploads/") && !expected[kind].has(r.public_id)) stale.push(r.public_id);
      cursor = body.next_cursor;
    } while (cursor);
    for (let i = 0; i < stale.length; i += 100) {
      const batch = stale.slice(i, i + 100);
      if (dry) { batch.forEach((id) => console.log("would delete", kind, id)); continue; }
      const q = new URLSearchParams(); batch.forEach((id) => q.append("public_ids[]", id)); q.set("invalidate", "true");
      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/resources/${kind}/upload?${q}`, { method: "DELETE", headers: { Authorization: auth } });
      const body = await res.json();
      if (!res.ok) { console.error(`Delete failed: ${body?.error?.message || res.statusText}`); process.exit(1); }
      batch.forEach((id) => console.log("deleted", kind, id)); removed += batch.length;
    }
  }
  console.log(`Pruned ${removed} file(s) no longer in public/.`);
}
if (fail) process.exit(1);
