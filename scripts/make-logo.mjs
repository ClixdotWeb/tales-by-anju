// Turns the supplied logo (on a cream background) into transparent web logos.
//   node scripts/make-logo.mjs path/to/logo.png
// Writes public/logo/tales-by-anju.png (for light backgrounds), tales-by-anju-light.png (for dark),
// mark.png (book only) and the favicons.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("..", import.meta.url));
const src = process.argv[2];
if (!src) throw new Error("Usage: node scripts/make-logo.mjs <logo.png>");
const OUT = path.join(root, "public", "logo");
fs.mkdirSync(OUT, { recursive: true });

const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const BG = [data[0], data[1], data[2]]; // paper colour from the top-left corner
const CREAM = [251, 243, 234];

/** Un-mix each pixel from the paper colour: returns RGBA with real transparency. */
function cutout({ light = false, keep = () => true } = {}) {
  const out = Buffer.alloc(W * H * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const p = (i / 3) | 0, x = p % W, y = (p / W) | 0;
    const c = [data[i], data[i + 1], data[i + 2]];
    let a = Math.max(...c.map((v, k) => (BG[k] - v) / BG[k]));
    a = a < 0.05 ? 0 : Math.min(1, (a - 0.05) / 0.95 * 1.06);
    if (!keep(x, y)) a = 0;
    if (a === 0) continue;
    let fg = c.map((v, k) => Math.max(0, Math.min(255, (v - (1 - a) * BG[k]) / a)));
    // Teal ink (blue stronger than red) becomes cream on the dark-background version; gold stays.
    if (light && fg[2] > fg[0]) fg = CREAM;
    out[j] = fg[0]; out[j + 1] = fg[1]; out[j + 2] = fg[2]; out[j + 3] = Math.round(a * 255);
  }
  return sharp(out, { raw: { width: W, height: H, channels: 4 } });
}

const save = async (img, file, w) => {
  const buf = await img.png().toBuffer();
  await sharp(buf).trim({ threshold: 1 }).extend({ top: 4, bottom: 4, left: 4, right: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .resize({ width: w, withoutEnlargement: true }).png({ compressionLevel: 9 }).toFile(path.join(OUT, file));
};

await save(cutout(), "tales-by-anju.png", 900);
await save(cutout({ light: true }), "tales-by-anju-light.png", 900);

// Book only (coordinates in the 1536×1024 source): the leaves reach right to x≈745 above y≈350,
// the word "tales" and the gold rule start at x≈592, and only the book's lower curve goes past that below y≈655.
const sx = W / 1536, sy = H / 1024;
const isMark = (x, y) => x < 750 * sx && (y < 350 * sy || x < 592 * sx || y >= 655 * sy);
// Drop small specks left at the crop edge (bits of the "t"): keep only shapes with at least 3% of the ink.
const markRaw = await cutout({ keep: isMark }).raw().toBuffer();
const seen = new Int32Array(W * H).fill(-1);
const sizes = [];
for (let s = 0; s < W * H; s++) {
  if (seen[s] !== -1 || markRaw[s * 4 + 3] < 20) continue;
  const id = sizes.length; let n = 0; const stack = [s]; seen[s] = id;
  while (stack.length) {
    const q = stack.pop(); n++;
    const x = q % W, y = (q / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, r = ny * W + nx;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && seen[r] === -1 && markRaw[r * 4 + 3] >= 20) { seen[r] = id; stack.push(r); }
    }
  }
  sizes.push(n);
}
const total = sizes.reduce((a, b) => a + b, 0);
const big = (x, y) => { const id = seen[y * W + x]; return id !== -1 && sizes[id] >= total * 0.03; };
const inMark = (x, y) => isMark(x, y) && (big(x, y) || [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && big(x + dx, y + dy)));
await save(cutout({ keep: inMark }), "mark.png", 400);
await save(cutout({ keep: inMark, light: true }), "mark-light.png", 400);

// Favicons: the book on a cream rounded square.
const mark = await sharp(path.join(OUT, "mark.png")).toBuffer();
for (const [size, file] of [[32, "favicon-32.png"], [180, "apple-icon.png"], [512, "icon-512.png"]]) {
  const pad = Math.round(size * 0.12), inner = size - pad * 2;
  const r = Math.round(size * 0.22);
  const bg = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" fill="#FBF3EA"/></svg>`);
  const m = await sharp(mark).resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  await sharp(bg).composite([{ input: m, left: pad, top: pad }]).png().toFile(path.join(root, "public", file));
}

for (const f of fs.readdirSync(OUT)) {
  const m = await sharp(path.join(OUT, f)).metadata();
  console.log(f, `${m.width}×${m.height}`);
}
