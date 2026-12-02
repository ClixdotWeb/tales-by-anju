// Generates original placeholder SVG artwork into /public.
// Run: npm run art   (re-run after editing data/books.json)
// Replace any file with a real JPG/PNG/WebP later and update the path in books.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const pub = (...p) => path.join(root, "public", ...p);
const books = JSON.parse(fs.readFileSync(path.join(root, "data", "books.json"), "utf8"));
for (const d of ["covers", "authors", "categories", "gallery"]) fs.mkdirSync(pub(d), { recursive: true });

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const PALETTES = [
  ["#2B1B14", "#D4A24C", "#F3E6D3"], ["#1F3A3D", "#E9C46A", "#F4EBDD"], ["#7A2E2E", "#F2D0A4", "#FBF3EA"],
  ["#3D2C5C", "#E8B4BC", "#F6EEF5"], ["#2F4A2B", "#D9C27A", "#F1EEDC"], ["#0F3554", "#F0B86E", "#EAF1F6"],
  ["#8B4A1F", "#FCE4C0", "#FFF7EC"], ["#4B1F3A", "#E5A54B", "#FAF0E8"], ["#24414F", "#9ED3C4", "#EEF7F4"],
  ["#5A3E2B", "#E7C9A0", "#F8EFE4"],
];
const FONT_SERIF = "Georgia, 'Times New Roman', serif";
const FONT_ML = "'Noto Sans Malayalam', 'Nirmala UI', Kartika, Manjari, sans-serif";

function wrap(text, max) {
  const words = text.split(/\s+/); const lines = []; let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max && line) { lines.push(line); line = w; } else line = (line + " " + w).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function motif(cat, fg, accent, seed) {
  const r = (n) => (seed % n);
  switch (cat) {
    case "novels": case "romance":
      return `<circle cx="${200 + r(60) - 30}" cy="250" r="70" fill="${accent}" opacity=".9"/>
        <path d="M0 330 Q100 290 200 330 T400 330 V400 H0Z" fill="${accent}" opacity=".25"/>
        <path d="M0 360 Q100 320 200 360 T400 360 V420 H0Z" fill="${accent}" opacity=".35"/>`;
    case "history":
      return `<g fill="none" stroke="${accent}" stroke-width="3" opacity=".9">
        <path d="M120 330 V230 L200 180 L280 230 V330"/><path d="M150 330 V250 M200 330 V240 M250 330 V250"/>
        <path d="M100 330 H300"/></g><circle cx="300" cy="160" r="18" fill="${accent}"/>`;
    case "stories":
      return `<g fill="${accent}"><path d="M90 320 L150 320 L170 290 L70 290Z" opacity=".9"/><path d="M118 290 V220 L160 280Z" opacity=".7"/></g>
        <path d="M0 330 Q50 315 100 330 T200 330 T300 330 T400 330" stroke="${accent}" stroke-width="3" fill="none" opacity=".6"/>
        <path d="M0 350 Q50 335 100 350 T200 350 T300 350 T400 350" stroke="${accent}" stroke-width="3" fill="none" opacity=".4"/>
        <circle cx="300" cy="200" r="34" fill="${accent}" opacity=".85"/>`;
    case "self-help":
      return `<g transform="translate(200 260)" fill="${accent}">${Array.from({ length: 12 }, (_, i) =>
        `<rect x="-3" y="-95" width="6" height="34" rx="3" transform="rotate(${i * 30})" opacity=".8"/>`).join("")}
        <circle r="46"/></g>`;
    case "kids":
      return `<circle cx="120" cy="200" r="30" fill="${accent}"/><path d="M230 180 L300 240 L250 250Z" fill="${accent}" opacity=".9"/>
        <path d="M250 250 Q230 300 200 330" stroke="${accent}" stroke-width="2" fill="none"/>
        <g fill="${accent}" opacity=".7"><circle cx="90" cy="330" r="40"/><circle cx="150" cy="345" r="34"/><circle cx="320" cy="340" r="44"/></g>`;
    case "biography":
      return `<ellipse cx="200" cy="230" rx="62" ry="78" fill="none" stroke="${accent}" stroke-width="4"/>
        <circle cx="200" cy="215" r="26" fill="${accent}" opacity=".9"/><path d="M155 290 Q200 240 245 290" fill="${accent}" opacity=".9"/>`;
    case "poetry":
      return `<path d="M200 170 C150 220 150 290 200 340 C250 290 250 220 200 170Z" fill="${accent}" opacity=".85"/>
        <path d="M200 180 V340" stroke="${fg}" stroke-width="2"/>${[0, 1, 2, 3].map((i) =>
        `<path d="M200 ${210 + i * 30} L${172 + i * 3} ${190 + i * 30} M200 ${210 + i * 30} L${228 - i * 3} ${190 + i * 30}" stroke="${fg}" stroke-width="1.5"/>`).join("")}`;
    case "religion": default:
      return `<path d="M200 170 C185 200 185 220 200 240 C215 220 215 200 200 170Z" fill="${accent}"/>
        <path d="M150 260 Q200 300 250 260 L240 290 Q200 310 160 290Z" fill="${accent}" opacity=".9"/>
        <circle cx="200" cy="215" r="60" fill="none" stroke="${accent}" stroke-width="1.5" opacity=".6"/>`;
  }
}

// Physical-book finish so covers read as printed objects, not flat graphics:
// paper grain, cloth weave (hardcovers), soft key light, edge vignette, hinge groove, worn edge.
function materialDefs(seed) {
  return `
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="${seed % 97}"/>
      <feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 0 1"/>
    </filter>
    <filter id="emboss" x="-5%" y="-20%" width="110%" height="140%">
      <feDropShadow dx="0" dy="1.6" stdDeviation=".6" flood-color="#000" flood-opacity=".5"/>
      <feDropShadow dx="0" dy="-.8" stdDeviation=".3" flood-color="#fff" flood-opacity=".18"/>
    </filter>
    <linearGradient id="keylight" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/>
    </linearGradient>
    <radialGradient id="vig" cx=".5" cy=".45" r=".78">
      <stop offset=".68" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/>
    </radialGradient>
    <pattern id="cloth" width="4" height="4" patternUnits="userSpaceOnUse">
      <path d="M0 .5H4M.5 0V4" stroke="#000" stroke-opacity=".08" stroke-width="1"/>
    </pattern>`;
}
function materialOverlay(hard) {
  return `
  ${hard ? '<rect width="400" height="600" fill="url(#cloth)"/>' : ""}
  <rect width="400" height="600" filter="url(#grain)" opacity=".1"/>
  <rect width="400" height="600" fill="url(#keylight)"/>
  <rect width="400" height="600" fill="url(#vig)"/>
  ${hard
    ? '<rect x="22" width="3" height="600" fill="#000" opacity=".3"/><rect x="25" width="1.5" height="600" fill="#fff" opacity=".16"/>'
    : '<rect x="11" width="1.5" height="600" fill="#000" opacity=".2"/>'}
  <rect x=".75" y=".75" width="398.5" height="598.5" rx="3" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.5"/>`;
}

function front(b) {
  const seed = hash(b.slug);
  const [bg, accent, light] = PALETTES[seed % PALETTES.length];
  const isMl = b.language === "Malayalam";
  const isHi = b.language === "Hindi";
  const titleFont = isMl || isHi ? FONT_ML.replace("'Noto Sans Malayalam'", isHi ? "'Noto Sans Devanagari', 'Nirmala UI'" : "'Noto Sans Malayalam'") : FONT_SERIF;
  const lines = wrap(b.title.replace(/:.*/, ""), isMl ? 12 : 16);
  const size = lines.length > 2 ? 30 : 38;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="400" height="600">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${bg}" stop-opacity=".82"/></linearGradient>
    ${materialDefs(seed)}
  </defs>
  <rect width="400" height="600" fill="url(#g)"/>
  <rect x="18" y="18" width="364" height="564" fill="none" stroke="${accent}" stroke-opacity=".5"/>
  ${motif(b.category, bg, accent, seed)}
  <text x="200" y="${430 - (lines.length - 1) * size * 0.55}" text-anchor="middle" font-family="${titleFont}" font-size="${size}" font-weight="700" fill="${light}" filter="url(#emboss)">
    ${lines.map((l, i) => `<tspan x="200" dy="${i === 0 ? 0 : size * 1.15}">${esc(l)}</tspan>`).join("")}
  </text>
  ${b.titleEn && (isMl || isHi) ? `<text x="200" y="515" text-anchor="middle" font-family="${FONT_SERIF}" font-style="italic" font-size="16" fill="${accent}">${esc(b.titleEn)}</text>` : ""}
  <text x="200" y="555" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" letter-spacing="3" fill="${light}" opacity=".85">${esc(b.author.toUpperCase())}</text>
  ${materialOverlay(b.format === "Hardcover")}
</svg>`;
}

function back(b) {
  const seed = hash(b.slug);
  const [bg, accent, light] = PALETTES[seed % PALETTES.length];
  const blurb = wrap(b.description, 34).concat();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="400" height="600">
  <defs>${materialDefs(seed)}</defs>
  <rect width="400" height="600" fill="${bg}"/>
  <rect x="18" y="18" width="364" height="564" fill="none" stroke="${accent}" stroke-opacity=".5"/>
  <text x="40" y="90" font-family="${FONT_SERIF}" font-size="22" font-style="italic" fill="${accent}">“</text>
  <text x="40" y="120" font-family="${FONT_SERIF}" font-size="17" fill="${light}">
    ${blurb.map((l, i) => `<tspan x="40" dy="${i === 0 ? 0 : 26}">${esc(l)}</tspan>`).join("")}
  </text>
  <text x="40" y="330" font-family="Arial, sans-serif" font-size="12" letter-spacing="2" fill="${accent}">TALES BY ANJU · ${esc(b.category.toUpperCase())}</text>
  <rect x="230" y="470" width="130" height="80" fill="#fff"/>
  ${Array.from({ length: 28 }, (_, i) => `<rect x="${240 + i * 4}" y="480" width="${(seed >> i) & 1 ? 2 : 1}" height="50" fill="#111"/>`).join("")}
  <text x="295" y="544" text-anchor="middle" font-family="monospace" font-size="9" fill="#111">${esc(b.isbn)}</text>
  ${materialOverlay(b.format === "Hardcover")}
</svg>`;
}

function portrait(name, i) {
  const [bg, accent, light] = PALETTES[(hash(name) + i) % PALETTES.length];
  const initials = name.replace(/^Dr\.\s*/, "").split(" ").map((w) => w[0]).join("").slice(0, 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">
  <rect width="300" height="300" fill="${light}"/>
  <circle cx="150" cy="120" r="56" fill="${accent}"/>
  <path d="M50 300 Q150 160 250 300Z" fill="${bg}"/>
  <text x="150" y="134" text-anchor="middle" font-family="${FONT_SERIF}" font-size="40" font-weight="700" fill="${bg}">${esc(initials)}</text>
</svg>`;
}

const CATS = { novels: "Novels", history: "History", stories: "Stories", "self-help": "Self Help", romance: "Romance", kids: "Kids", biography: "Biography", poetry: "Poetry", religion: "Religion" };
function categoryTile(slug, i) {
  const [bg, accent, light] = PALETTES[(i * 3) % PALETTES.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500">
  <rect width="400" height="500" fill="${bg}"/>
  <g transform="translate(0 20)">${motif(slug, bg, accent, i * 17)}</g>
  ${[0, 1, 2, 3, 4].map((k) => `<rect x="${60 + k * 58}" y="${380 - (k % 2) * 14}" width="${44 + (k % 3) * 4}" height="${90 + (k % 2) * 14}" rx="3" fill="${k % 2 ? accent : light}" opacity=".9"/>`).join("")}
  <rect x="40" y="470" width="320" height="10" rx="4" fill="${light}" opacity=".6"/>
</svg>`;
}

function galleryImage(i) {
  const [bg, accent, light] = PALETTES[i % PALETTES.length];
  const h = [500, 400, 600, 450, 550, 400][i % 6];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 ${h}" width="400" height="${h}">
  <rect width="400" height="${h}" fill="${light}"/>
  <rect x="0" y="${h * 0.62}" width="400" height="${h * 0.38}" fill="${bg}" opacity=".12"/>
  ${Array.from({ length: 5 + (i % 4) }, (_, k) => {
    const w = 34 + ((k * 7 + i) % 14), x = 40 + k * 52, bh = 110 + ((k * 23 + i * 11) % 70);
    return `<rect x="${x}" y="${h * 0.62 - bh}" width="${w}" height="${bh}" rx="3" fill="${k % 2 ? bg : accent}"/>
      <rect x="${x + 6}" y="${h * 0.62 - bh + 14}" width="${w - 12}" height="3" fill="${light}" opacity=".7"/>`;
  }).join("")}
  <rect x="20" y="${h * 0.62}" width="360" height="10" rx="3" fill="#8B6A4A"/>
  <circle cx="320" cy="${h * 0.22}" r="38" fill="${accent}" opacity=".5"/>
</svg>`;
}

let n = 0;
for (const b of books) {
  fs.writeFileSync(pub("covers", `${b.slug}.svg`), front(b));
  fs.writeFileSync(pub("covers", `${b.slug}-back.svg`), back(b));
  n += 2;
}
const authors = [...new Map(books.map((b) => [b.authorSlug, b.author])).entries()];
authors.forEach(([slug, name], i) => { fs.writeFileSync(pub("authors", `${slug}.svg`), portrait(name, i)); n++; });
Object.keys(CATS).forEach((slug, i) => { fs.writeFileSync(pub("categories", `${slug}.svg`), categoryTile(slug, i)); n++; });
for (let i = 1; i <= 12; i++) { fs.writeFileSync(pub("gallery", `gallery-${i}.svg`), galleryImage(i)); n++; }

// Favicon / OG
fs.writeFileSync(pub("favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#2B1B14"/><path d="M12 22 Q22 17 32 22 V48 Q22 43 12 48Z" fill="#FBF3EA"/><path d="M52 22 Q42 17 32 22 V48 Q42 43 52 48Z" fill="#F3E6D3"/><path d="M44 8 L36 30" stroke="#D4A24C" stroke-width="3" stroke-linecap="round"/></svg>`);
fs.writeFileSync(pub("og.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#FBF3EA"/><text x="600" y="300" text-anchor="middle" font-family="${FONT_SERIF}" font-size="96" font-weight="700" fill="#2B1B14">Tales by Anju</text><text x="600" y="380" text-anchor="middle" font-family="${FONT_SERIF}" font-style="italic" font-size="40" fill="#A87A2A">Stories worth turning pages for.</text></svg>`);
console.log(`Generated ${n + 2} SVG files in /public`);

// Convert every artwork SVG to WebP at 2x. The site uses the .webp files: browsers decode raster
// images off the main thread, while SVG images are rasterised on it and cause scroll hitches.
const sharp = (await import("sharp")).default;
let w = 0;
for (const dir of ["covers", "authors", "categories", "gallery"]) {
  for (const f of fs.readdirSync(pub(dir)).filter((x) => x.endsWith(".svg"))) {
    await sharp(pub(dir, f), { density: 144 }).webp({ quality: 86 }).toFile(pub(dir, f.replace(/\.svg$/, ".webp")));
    w++;
  }
}
console.log(`Converted ${w} images to WebP`);
