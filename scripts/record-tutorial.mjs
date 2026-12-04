// Records the admin dashboard tutorial video with captions and a visible cursor.
// Needs the site running on http://localhost:3000 and Chrome installed.
//   npm i -D playwright-core   (once)
//   node scripts/record-tutorial.mjs
// Output: public/tutorial/admin-tutorial.webm, poster.jpg and src/components/admin/tutorialChapters.json
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("..", import.meta.url));
const OUT = path.join(root, "public", "tutorial");
const B = process.env.SITE_URL || "http://localhost:3000";
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const SIZE = { width: 1280, height: 720 };
fs.mkdirSync(OUT, { recursive: true });

/* ---------- sample data so every section has something to show ---------- */
const day = (n) => new Date(Date.now() - n * 864e5).toISOString();
const addr = (name, city, state, postcode, country = "India") => ({ name, phone: "+91 98470 00000", line1: "12 Temple Road", line2: "", city, state, postcode, country });
const order = (id, n, name, email, items, pay, status, city = "Kochi", state = "Kerala", pc = "682011") => {
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = subtotal >= 999 ? 0 : 49;
  return { id, createdAt: day(n), email, items, subtotal, discount: 0, shipping, total: subtotal + shipping, currency: "INR", paymentMethod: pay, shippingMethod: "Standard (India Post / courier) (3–6 business days)", address: addr(name, city, state, pc), status };
};
const SEED = {
  state: {
    cookieConsent: "accepted",
    announcementClosed: false,
    user: null,
    users: [
      { name: "Anju (Admin)", email: "admin@talesbyanju.example", password: "admin123", role: "admin" },
      { name: "Riya Menon", email: "riya@example.com", password: "secret1", role: "customer" },
      { name: "Arjun Nair", email: "arjun@example.com", password: "secret1", role: "customer" },
    ],
    orders: [
      order("TBA-7QK2M41", 0, "Riya Menon", "riya@example.com", [{ id: "004", title: "Chemmeen", qty: 1, price: 260 }, { id: "019", title: "Matilda", qty: 1, price: 350 }], "Card (test)", "Placed"),
      order("TBA-6PX9D22", 2, "Arjun Nair", "arjun@example.com", [{ id: "001", title: "Randamoozham (The Second Turn)", qty: 2, price: 450 }], "UPI (test) arjun@okbank", "Shipped", "Thrissur", "Kerala", "680001"),
      order("TBA-5MZ3H87", 5, "Meera Pillai", "meera@example.com", [{ id: "015", title: "Atomic Habits", qty: 1, price: 599 }, { id: "014", title: "Ikigai", qty: 1, price: 399 }], "Cash on delivery", "Delivered", "Bengaluru", "Karnataka", "560001"),
      order("TBA-4LN8B10", 9, "Riya Menon", "riya@example.com", [{ id: "002", title: "Goat Days", qty: 1, price: 399 }], "Razorpay (mock)", "Delivered"),
    ],
    returns: [{ id: "RET-M1X7Q2", orderId: "TBA-4LN8B10", email: "riya@example.com", reason: "The cover arrived bent at the corner.", status: "Requested", createdAt: day(1) }],
    enquiries: [{ id: "enq-1", name: "Sneha Varghese", email: "sneha@example.com", topic: "Bulk order", message: "Hello! Our book club has 15 members. Do you offer a discount if we order 15 copies of Chemmeen together?", status: "New", createdAt: day(0) }],
    reviews: [{ id: "rev-1", bookId: "004", name: "Arjun", rating: 5, text: "A timeless story, beautifully printed. Arrived well packed.", date: day(3) }],
  },
  version: 1,
};

/* ---------- overlay helpers injected into every page ---------- */
const OVERLAY = () => {
  const css = `
    nextjs-portal{display:none!important}
    #tut-cursor{position:fixed;z-index:2147483647;width:22px;height:22px;margin:-3px 0 0 -3px;pointer-events:none;transition:transform .12s}
    #tut-cursor.down{transform:scale(.8)}
    .tut-ripple{position:fixed;z-index:2147483646;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #D4A24C;pointer-events:none;animation:tutr .55s ease-out forwards}
    @keyframes tutr{from{transform:scale(.3);opacity:1}to{transform:scale(1.4);opacity:0}}
    #tut-cap{pointer-events:none;position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483645;max-width:880px;width:calc(100% - 80px);background:rgba(43,27,20,.94);color:#FBF3EA;border-radius:18px;padding:14px 22px;font:500 17px/1.45 Montserrat,system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.35);transition:opacity .3s}
    #tut-cap b{display:block;color:#EBCB8B;font-size:12px;letter-spacing:.14em;text-transform:uppercase;margin-bottom:3px}
    #tut-title{pointer-events:none;position:fixed;inset:0;z-index:2147483644;display:grid;place-items:center;background:#2E1210;color:#FBF3EA;text-align:center;font-family:Montserrat,system-ui,sans-serif}
    #tut-title h1{font-size:44px;margin:0 0 10px;font-weight:700}#tut-title p{font-size:20px;color:#EBCB8B;margin:0}
    #tut-mark{position:fixed;left:0;top:0;width:8px;height:8px;z-index:2147483647;pointer-events:none}
    .tut-spot{outline:3px solid #D4A24C!important;outline-offset:4px!important;border-radius:14px}
  `;
  const add = () => {
    if (document.getElementById("tut-style")) return;
    const s = document.createElement("style"); s.id = "tut-style"; s.textContent = css; document.head.appendChild(s);
    const c = document.createElement("div"); c.id = "tut-cursor";
    c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l15 9-6.5 1.6L9.6 19z" fill="#2B1B14" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(c);
    addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", (e) => { c.classList.add("down"); const r = document.createElement("div"); r.className = "tut-ripple"; r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px"; document.body.appendChild(r); setTimeout(() => r.remove(), 600); }, true);
    addEventListener("mouseup", () => c.classList.remove("down"), true);
  };
  window.__cap = (title, text) => {
    let el = document.getElementById("tut-cap");
    if (!text) { el?.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "tut-cap"; document.body.appendChild(el); }
    el.innerHTML = `<b>${title}</b>${text}`;
  };
  window.__mark = (rgb) => { let m = document.getElementById("tut-mark"); if (!m) { m = document.createElement("div"); m.id = "tut-mark"; document.body.appendChild(m); } m.style.background = rgb; };
  window.__title = (h, p) => { document.getElementById("tut-title")?.remove(); if (!h) return; const d = document.createElement("div"); d.id = "tut-title"; d.innerHTML = `<div><h1>${h}</h1><p>${p}</p></div>`; document.body.appendChild(d); };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", add); else add();
};

/* ---------- record ---------- */
const browser = await chromium.launch({ executablePath: CHROME });
const setup = await browser.newContext({ viewport: SIZE });
const sp = await setup.newPage();
await sp.goto(B, { waitUntil: "networkidle" });
await sp.evaluate((s) => localStorage.setItem("tales-by-anju", JSON.stringify(s)), SEED);
const storageState = await setup.storageState();
await setup.close();

const ctx = await browser.newContext({ viewport: SIZE, storageState, recordVideo: { dir: OUT, size: SIZE } });
await ctx.addInitScript(OVERLAY);
const p = await ctx.newPage();
const t0 = Date.now();
const chapters = [];
const wait = (ms) => p.waitForTimeout(ms);
// Each chapter paints the corner marker a different colour; after recording we find where each colour first appears.
const PALETTE = ["#ff0000", "#00ff00", "#0000ff", "#ffff00", "#ff00ff", "#00ffff", "#ff8000", "#8000ff", "#00ff80", "#ff0080", "#80ff00", "#0080ff", "#ff60c0", "#60c0ff", "#c060ff", "#c0ff60"];
const chapter = async (label) => {
  chapters.push({ label, t: Math.max(0, Math.round((Date.now() - t0) / 100 - 3) / 10) });
  await p.evaluate((c) => window.__mark(c), PALETTE[chapters.length - 1]);
};
const cap = (title, text, ms = 3200) => p.evaluate(([a, b]) => window.__cap(a, b), [title, text]).then(() => wait(ms));
let mx = 640, my = 360;
const moveTo = async (loc) => {
  await loc.scrollIntoViewIfNeeded();
  const bx = await loc.boundingBox();
  const x = bx.x + bx.width / 2, y = bx.y + bx.height / 2;
  await p.mouse.move(x, y, { steps: 22 }); mx = x; my = y; await wait(250);
};
const click = async (loc) => { await moveTo(loc); await p.mouse.down(); await wait(90); await p.mouse.up(); await wait(450); };
const spot = async (loc, ms = 1800) => { await moveTo(loc); await loc.evaluate((e) => e.classList.add("tut-spot")); await wait(ms); await loc.evaluate((e) => e.classList.remove("tut-spot")); };
const type = async (loc, text) => { await click(loc); await loc.fill(""); await p.keyboard.type(text, { delay: 55 }); await wait(300); };
const tab = (name) => p.getByRole("tab", { name: new RegExp("^" + name) });
const go = async (name) => { await click(tab(name)); await wait(600); };
const section = async (label, name) => { await go(name); await chapter(label); };

// Intro
await p.goto(B + "/login", { waitUntil: "networkidle" });
await p.mouse.move(mx, my);
await p.evaluate(() => window.__title("Admin dashboard tutorial", "Tales by Anju · how to run your shop"));
await wait(600);
await p.screenshot({ path: path.join(OUT, "poster.jpg"), type: "jpeg", quality: 85 });
await wait(2600);
await p.evaluate(() => window.__title(""));

await chapter("Logging in");
await cap("Step 1 · Log in", "Open yoursite.com/login and enter your admin email and password.", 1500);
await type(p.locator("#a-email"), "admin@talesbyanju.example");
await type(p.locator("#a-pass"), "admin123");
await click(p.getByRole("button", { name: "Log in" }));
await p.waitForURL(/account/);
await cap("Step 1 · Log in", "Then open yoursite.com/admin. (The Admin dashboard link is also in the account menu.)", 1200);
await p.goto(B + "/admin", { waitUntil: "networkidle" }); await wait(800);
await p.mouse.move(mx, my);

await chapter("Dashboard");
await cap("Dashboard", "Your shop at a glance: revenue, orders, books and low stock. Click any card to open that section.", 1200);
await spot(p.locator("[aria-label='Shop summary'] button").first(), 1600);
await spot(p.getByRole("button", { name: /new enquiry/ }), 1400);
await cap("Dashboard", "The left menu has every section. Gold badges show things waiting for you: new orders, enquiries, returns.", 3400);

await section("Orders", "Orders");
await cap("Orders", "Every order, newest first. Change the status as you pack and ship it. The customer sees it in their account.", 1500);
const st = p.getByRole("combobox", { name: "Status for TBA-7QK2M41" });
await click(st); await wait(500); await click(p.getByRole("option", { name: "Packed" })); await wait(1400);

await section("Payments", "Payments");
await cap("Payments", "How each order was paid, what has been received and what is still due on delivery.", 3600);

await section("Returns", "Returns");
await cap("Returns", "Customers request a return from their account. Approve or reject it, and mark Refunded once you've paid them back.", 1500);
await click(p.getByRole("combobox", { name: /Status for RET-/ })); await wait(500); await click(p.getByRole("option", { name: "Approved" })); await wait(1400);

await section("Products", "Products");
await cap("Products", "All your books. Change category, price, stock or status right in the table. It saves instantly.", 1500);
await type(p.getByRole("textbox", { name: "Search books" }), "goat");
await wait(600);
await cap("Products", "Click the pencil to edit everything about a book: title, author, prices, description and more.", 800);
await click(p.getByRole("button", { name: /^Edit Goat Days/ })); await wait(800);
await type(p.locator("#eb-price"), "379");
await click(p.getByRole("button", { name: "Save changes" })); await wait(900);
await p.getByRole("textbox", { name: "Search books" }).fill("");
await cap("Products", "To add a new book, use the Add book button.", 600);
await click(p.getByRole("button", { name: "Add book" })); await wait(900);
await cap("Add a book", "Fill in the details, upload a cover photo, and check the live preview on the right before adding.", 3800);
await click(p.getByRole("button", { name: /Back to products/ }));

await section("Categories", "Categories");
await cap("Categories", "Add new shelves, rename them or change their photo. New categories appear on the home page and in the shop.", 1200);
await click(p.getByRole("button", { name: "Add category" })); await wait(700);
await type(p.locator("#cat-name"), "Travel");
await type(p.locator("#cat-nameMl"), "യാത്ര");
await click(p.getByRole("dialog").getByRole("button", { name: "Add category" })); await wait(1500);

await section("Contents", "Contents");
await cap("Contents", "Edit the messages in the top announcement bar and the big heading on the home page. Click Save content.", 4200);

await section("Shipping", "Shipping");
await cap("Shipping", "Delivery charges for India, the UK and the rest of the world, plus the free-shipping limit. Checkout uses these.", 4200);

await section("Customers", "Customers");
await cap("Customers", "Everyone who has signed up or ordered, with how many orders they've placed and how much they've spent.", 3800);

await section("Coupons", "Coupons");
await cap("Coupons", "Create discount codes. Switch one off at any time with its toggle.", 600);
await click(p.getByRole("button", { name: "New coupon" })); await wait(600);
await type(p.locator("#cp-code"), "ONAM20");
await type(p.locator("#cp-value"), "20");
await click(p.getByRole("button", { name: "Save", exact: true })); await wait(1500);

await section("Reviews & reports", "Reviews");
await cap("Reviews", "Reviews customers write on book pages. Delete any that aren't appropriate.", 3000);
await go("Reports");
await cap("Reports", "Sales totals and charts: orders by status, revenue by category and your best-selling books.", 3600);

await section("Enquiries", "Enquiries");
await cap("Enquiries", "Messages from the Contact page. Click one to read it, then reply by email.", 900);
await click(p.locator("li button[aria-expanded]").first()); await wait(2600);

await section("Settings", "Settings");
await cap("Settings", "Change your admin name, login email and password here. Use a strong password you don't use anywhere else.", 3800);
await spot(p.getByRole("link", { name: "View site" }).last(), 1200);
await cap("You're all set", "Use View site to see your changes in the shop, and Log out when you're done.", 3000);
await p.evaluate(() => window.__cap("", ""));
await p.evaluate(() => window.__title("You're ready!", "Open this tutorial any time from “How to use” in the menu."));
await wait(3000);

const duration = Math.round((Date.now() - t0) / 1000);
const video = p.video();
await ctx.close();
await video.saveAs(path.join(OUT, "admin-tutorial.webm"));
await video.delete();

// The recorder writes a slightly longer video than wall-clock time, so scale chapter marks to its real length.
const probe = await browser.newPage();
await probe.goto(`${B}/tutorial/admin-tutorial.webm?v=${Date.now()}`, { waitUntil: "load" });
await probe.waitForTimeout(500);
const real = await probe.evaluate(() => new Promise((r) => {
  const v = document.querySelector("video");
  if (v.duration) r(v.duration); else v.onloadedmetadata = () => r(v.duration);
}));
// Scan the video for the marker colours (exact), falling back to scaled wall-clock times.
const found = await probe.evaluate(async ({ n, palette }) => {
  const v = document.querySelector("video");
  const cv = document.createElement("canvas"); cv.width = 16; cv.height = 16; const ctx = cv.getContext("2d", { willReadFrequently: true });
  const pal = palette.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const firstSeen = new Array(n).fill(null);
  let last = -1; // chapters must appear in order
  for (let t = 0; t < v.duration; t += 0.2) {
    await new Promise((r) => { v.onseeked = r; v.currentTime = t; });
    ctx.drawImage(v, 0, 0, 16, 16, 0, 0, 16, 16);
    const [r, g, b] = ctx.getImageData(3, 3, 1, 1).data;
    let best = -1, bd = 1e9;
    pal.forEach(([pr, pg, pb], i) => { const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2; if (d < bd) { bd = d; best = i; } });
    if (bd < 3000 && best < n && best > last && firstSeen[best] === null) { firstSeen[best] = t; last = best; }
  }
  return firstSeen;
}, { n: chapters.length, palette: PALETTE });
await browser.close();
const k = real / duration;
chapters.forEach((c, i) => { c.t = Math.max(0, Math.round(((found[i] ?? c.t * k) - 0.2) * 10) / 10); });

fs.writeFileSync(path.join(root, "src", "components", "admin", "tutorialChapters.json"), JSON.stringify({ duration: Math.round(real), chapters }, null, 2) + "\n");
console.log(`Recorded ${Math.round(real)}s, ${chapters.length} chapters → public/tutorial/admin-tutorial.webm`);
