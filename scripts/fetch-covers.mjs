// Downloads real cover images from the Open Library Covers API, then builds sharper web versions.
// Run after build-seed: node scripts/fetch-covers.mjs   (add --force to re-download originals)
// API docs: https://openlibrary.org/dev/docs/api/covers
//
// Open Library scans top out around 330×500 px, which looks soft on 2× (retina) screens. So each
// original is kept in data/cover-cache/ and an enhanced copy is written to public/covers/<slug>.jpg:
// 2× Lanczos upscale, light de-noise of JPEG artefacts, unsharp mask, high-quality JPEG.
// The cover's real height/width ratio is stored as `coverRatio` so the 3D book matches its shape
// instead of cropping it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("..", import.meta.url));
const dataFile = path.join(root, "data", "books.json");
const books = JSON.parse(fs.readFileSync(dataFile, "utf8"));
const force = process.argv.includes("--force");
const cache = path.join(root, "data", "cover-cache");
const outDir = path.join(root, "public", "covers");
fs.mkdirSync(cache, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

let ok = 0;
for (const b of books) {
  if (!b.coverId) { console.log(`skip ${b.slug}: no coverId`); continue; }
  const raw = path.join(cache, `${b.slug}-${b.coverId}.jpg`);
  if (!fs.existsSync(raw) || force) {
    const res = await fetch(`https://covers.openlibrary.org/b/id/${b.coverId}-L.jpg`, { headers: { "User-Agent": "TalesByAnju-site/1.0" } });
    if (!res.ok) { console.log(`FAILED ${b.slug}: HTTP ${res.status}`); continue; }
    fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
    await new Promise((r) => setTimeout(r, 250)); // be polite to the free API
  }

  const meta = await sharp(raw).metadata();
  // Trim the thin white/grey scan border some covers have, then measure the real shape.
  const trimmed = await sharp(raw).trim({ threshold: 18 }).toBuffer({ resolveWithObject: true }).catch(() => null);
  const src = trimmed && trimmed.info.width > meta.width * 0.85 && trimmed.info.height > meta.height * 0.85 ? trimmed.data : await sharp(raw).toBuffer();
  const m = await sharp(src).metadata();
  const targetW = Math.max(640, m.width * 2);

  await sharp(src)
    .median(3) // soften blocky JPEG artefacts before enlarging
    .resize({ width: targetW, kernel: "lanczos3" })
    .sharpen({ sigma: 1.1, m1: 0.6, m2: 2.2 })
    .modulate({ saturation: 1.04 })
    .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toFile(path.join(outDir, `${b.slug}.jpg`));

  b.coverRatio = Math.round((m.height / m.width) * 1000) / 1000;
  ok++;
}

fs.writeFileSync(dataFile, JSON.stringify(books, null, 2) + "\n");
console.log(`${ok}/${books.length} covers enhanced in public/covers (originals in data/cover-cache)`);
