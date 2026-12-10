/**
 * Moves images uploaded through the admin BEFORE Cloudinary was set up (stored in UPLOAD_DIR and saved
 * in the database as /uploads/<name>) to Cloudinary, and points the books and categories at the new URLs.
 *
 * Run once on the server (or anywhere that can reach the database and UPLOAD_DIR):
 *   node --env-file=.env.local scripts/migrate-uploads-to-cloudinary.mjs [--dry]
 *
 * The local files are left in place, so nothing is lost if something goes wrong.
 * Running it again is safe: images that are already on Cloudinary are skipped.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const { DATABASE_URL, CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
if (!DATABASE_URL || !cloud || !key || !secret) {
  console.error("Set DATABASE_URL, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.");
  process.exit(1);
}
const dry = process.argv.includes("--dry");
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
const LOCAL = /^\/uploads\/([a-f0-9]{32})\.(jpg|png|webp)$/;
const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

const done = new Map(); // local url -> cloudinary url (one upload per file, even if several rows use it)
async function upload(url) {
  if (done.has(url)) return done.get(url);
  const [, id, ext] = LOCAL.exec(url);
  const bytes = await fs.readFile(path.join(UPLOAD_DIR, `${id}.${ext}`));
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { overwrite: "true", public_id: `talesbyanju/uploads/${id}`, timestamp };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));
  form.set("api_key", key);
  form.set("signature", crypto.createHash("sha1").update(toSign + secret).digest("hex"));
  form.set("file", new Blob([bytes], { type: MIME[ext] }), `${id}.${ext}`);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: "POST", body: form });
  const body = await res.json();
  if (!res.ok || !body.secure_url) throw new Error(body?.error?.message || res.statusText);
  done.set(url, body.secure_url);
  return body.secure_url;
}

const sql = postgres(DATABASE_URL, { max: 1 });
let moved = 0, failed = 0;
try {
  const targets = [
    { table: "books", key: "id", fields: ["cover", "backCover"] },
    { table: "categories", key: "slug", fields: ["image"] },
  ];
  for (const t of targets) {
    const rows = await sql`select ${sql(t.key)} as k, data from ${sql(t.table)} where data::text like '%/uploads/%'`;
    for (const row of rows) {
      const data = { ...row.data };
      let changed = false;
      for (const f of t.fields) {
        if (!LOCAL.test(data[f] ?? "")) continue;
        if (dry) { console.log(`would move ${t.table}/${row.k} ${f}: ${data[f]}`); continue; }
        try {
          data[f] = await upload(data[f]);
          changed = true; moved++;
          console.log(`moved ${t.table}/${row.k} ${f}`);
        } catch (e) {
          failed++;
          console.error(`FAILED ${t.table}/${row.k} ${f} (${data[f]}): ${e.message}`);
        }
      }
      if (changed) await sql`update ${sql(t.table)} set data = ${sql.json(data)} where ${sql(t.key)} = ${row.k}`;
    }
  }
} finally {
  await sql.end();
}
console.log(dry ? "Dry run: nothing changed." : `Done. moved ${moved}, failed ${failed}. Local files were kept.`);
if (failed) process.exit(1);
