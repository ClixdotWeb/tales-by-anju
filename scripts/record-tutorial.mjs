// Records the admin dashboard tutorial video with a spoken voice-over, captions and a visible cursor.
//
// Needs (Windows):
//   - the site running on http://localhost:3000 with its database (npm run dev)
//   - Google Chrome installed
//   - ffmpeg with libopus: set FFMPEG_PATH, or `npm i -D ffmpeg-static`, or have ffmpeg on PATH
//   - the Windows "Microsoft Heera" voice (Settings → Time & language → Speech); set TUTORIAL_VOICE for another
// Run:  node scripts/record-tutorial.mjs
// Output: public/tutorial/admin-tutorial.webm (video + voice), poster.jpg and src/components/admin/tutorialChapters.json
//
// It adds temporary sample orders, requests and a temporary admin login (never your real one), and removes them at the end.
// Forms shown in the video are cancelled, so your books, categories and coupons are not changed.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import postgres from "postgres";
import bcrypt from "bcryptjs";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("..", import.meta.url));
const OUT = path.join(root, "public", "tutorial");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "tba-tutorial-"));
const B = process.env.SITE_URL || "http://localhost:3000";
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const VOICE = process.env.TUTORIAL_VOICE || "Heera";
const SIZE = { width: 1280, height: 720 };
fs.mkdirSync(OUT, { recursive: true });

function env(key) {
  if (process.env[key]) return process.env[key];
  for (const f of [".env.local", ".env"]) {
    const p = path.join(root, f);
    if (!fs.existsSync(p)) continue;
    const m = fs.readFileSync(p, "utf8").match(new RegExp(`^${key}=(.*)$`, "m"));
    if (m && m[1].trim()) return m[1].trim();
  }
}
function ffmpegPath() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try { return require("ffmpeg-static"); } catch { return "ffmpeg"; }
}
const DATABASE_URL = env("DATABASE_URL");
if (!DATABASE_URL) throw new Error("DATABASE_URL is not set (.env.local).");

/* =====================================================================
   THE SCRIPT: what is said, and what happens on screen while it is said.
   Each scene starts with its line; the next scene waits until the line ends.
   ===================================================================== */
let p; // the recording page (set below)
const wait = (ms) => p.waitForTimeout(ms);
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
const nav = async (name) => { await click(p.locator("aside").first().getByRole("button", { name: new RegExp("^" + name) })); await wait(700); };
const card = (heading) => p.locator("h2", { hasText: new RegExp(`^${heading}$`) }).locator("xpath=ancestor::div[contains(@class,'rounded-[22px]')][1]");
const cancelDialog = async () => { await wait(600); await click(p.getByRole("dialog").getByRole("button", { name: "Cancel" })); };

const TEMP_ADMIN = "admin@talesbyanju.example";
const TEMP_PASS = crypto.randomBytes(9).toString("base64url");

const SCENES = [
  { title: "intro", say: "Welcome to the Tales by Anju admin dashboard. This short tour shows you how to run your shop, one section at a time.",
    act: async () => { await p.evaluate(() => window.__title("Admin dashboard tutorial", "Tales by Anju · how to run your shop")); } },

  { chapter: "Logging in", title: "Log in", say: "To start, open your website's login page, and sign in with your admin email and password.",
    act: async () => {
      await p.evaluate(() => window.__title(""));
      await type(p.locator("#a-email"), TEMP_ADMIN);
      await type(p.locator("#a-pass"), TEMP_PASS);
    } },
  { title: "Log in", say: "You'll land straight on your dashboard.",
    act: async () => {
      await click(p.getByRole("button", { name: "Log in", exact: true }));
      await p.waitForURL(/\/admin/);
      await p.getByText("Total Revenue").first().waitFor();
      await p.mouse.move(mx, my);
    } },

  { chapter: "Dashboard", title: "Dashboard", say: "The dashboard shows your shop at a glance. The dark card is your total revenue, next to orders, new customers and books sold. Each card shows the change from the previous period.",
    act: async () => { await spot(p.locator("[aria-label='Shop summary'] button").first(), 2200); await spot(p.locator("[aria-label='Shop summary'] button").nth(1), 1400); } },
  { title: "Dashboard", say: "Use day, week, month and year to change the period.",
    act: async () => { await click(p.getByRole("button", { name: "Week", exact: true })); await wait(900); await click(p.getByRole("button", { name: "Month", exact: true })); } },
  { title: "Dashboard", say: "The chart shows your revenue over time, and the calendar marks the days you received orders. Below, you'll see your latest orders and their status.",
    act: async () => { await spot(card("Total Revenue"), 2600); await spot(p.getByRole("button", { name: "Next week" }).locator("xpath=ancestor::div[contains(@class,'rounded-[22px]')][1]"), 2200); await spot(p.locator("section[aria-labelledby='latest-h']"), 1800); } },
  { title: "Dashboard", say: "The bell lists everything waiting for you, like new orders and pre-book requests. And the search box finds any order, book or customer.",
    act: async () => {
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" })); await wait(600);
      await click(p.getByRole("button", { name: /^Notifications/ })); await wait(2200);
      await p.keyboard.press("Escape");
      await type(p.getByPlaceholder("Search..."), "Riya"); await wait(1800);
      await p.getByPlaceholder("Search...").fill(""); await p.keyboard.press("Escape");
    } },

  { chapter: "Orders", title: "Orders", say: "Orders lists every order, newest first. As you pack and ship, change the status here. Your customer sees the update in their account.",
    act: async () => {
      await nav("Orders");
      await click(p.getByRole("combobox", { name: "Status for TUT-7QK2M41" })); await wait(500);
      await click(p.getByRole("option", { name: "Packed" }));
    } },

  { chapter: "Pre-books", title: "Pre-books", say: "Pre-books collects requests from the pre-order page, for featured books and for any other book. Mark each one as contacted or fulfilled as you go.",
    act: async () => {
      await nav("Pre-books");
      await click(p.getByRole("combobox", { name: "Status for PB-TUT1" })); await wait(500);
      await click(p.getByRole("option", { name: "Contacted" }));
    } },

  { chapter: "Products", title: "Products", say: "Products has all your books. Change the category, price or stock right in the table, and it saves instantly.",
    act: async () => { await nav("Products"); await type(p.getByRole("textbox", { name: "Search books" }), "goat"); } },
  { title: "Products", say: "Click the pencil to edit everything about a book: the title, author, prices and description.",
    act: async () => { await click(p.getByRole("button", { name: /^Edit Goat Days/ })); await wait(1800); await cancelDialog(); await p.getByRole("textbox", { name: "Search books" }).fill(""); } },
  { title: "Add a book", say: "To add a new book, use the Add book button. Fill in the details, upload a cover photo, and check the preview before you save.",
    act: async () => { await click(p.getByRole("button", { name: "Add book" })); await wait(1200); await p.mouse.wheel(0, 400); await wait(1500); await p.mouse.wheel(0, -400); await wait(600); await click(p.getByRole("button", { name: /Back to products/ })); } },

  { chapter: "Categories", title: "Categories", say: "Categories are the shelves your books sit on. Add a new one, rename it or change its photo, and it appears in the shop and on the home page.",
    act: async () => {
      await nav("Categories");
      await click(p.getByRole("button", { name: "Add category" })); await wait(600);
      await type(p.locator("#cat-name"), "Travel");
      await cancelDialog();
    } },

  { chapter: "Customers", title: "Customers", say: "Customers shows everyone who has signed up or ordered, with how many orders they've placed and how much they've spent.",
    act: async () => { await nav("Customers"); } },

  { chapter: "Payments", title: "Payments", say: "Payments shows how each order was paid, and what is still due on delivery.",
    act: async () => { await nav("Payments"); } },

  { chapter: "Returns", title: "Returns", say: "When a customer asks for a return, it appears here. Approve or reject it, and mark it refunded once you've paid them back.",
    act: async () => {
      await nav("Returns");
      await click(p.getByRole("combobox", { name: /Status for RET-TUT/ })); await wait(500);
      await click(p.getByRole("option", { name: "Approved" }));
    } },

  { chapter: "Reports", title: "Reports", say: "Reports gives you your sales totals, orders by status, revenue by category, and your best-selling books.",
    act: async () => { await nav("Reports"); } },

  { chapter: "Coupons", title: "Coupons", say: "Coupons lets you create discount codes for checkout. You can switch any code off at any time.",
    act: async () => {
      await nav("Coupons");
      await click(p.getByRole("button", { name: "New coupon" })); await wait(500);
      await type(p.locator("#cp-code"), "ONAM20");
      await cancelDialog();
    } },

  { chapter: "Reviews", title: "Reviews", say: "Reviews shows what customers write on book pages. You can remove any that aren't appropriate.",
    act: async () => { await nav("Reviews"); } },

  { chapter: "Enquiries", title: "Enquiries", say: "Enquiries holds the messages from your contact page. Open one to read it, then reply by email.",
    act: async () => { await nav("Enquiries"); await click(p.locator("li button[aria-expanded]").first()); } },

  { chapter: "Contents", title: "Contents", say: "Contents is where you edit the announcement bar messages, and the big heading on the home page.",
    act: async () => { await nav("Contents"); } },

  { chapter: "Shipping", title: "Shipping", say: "Shipping sets your delivery charges for India, the U K and the rest of the world, and the free shipping limit.",
    act: async () => { await nav("Shipping"); } },

  { chapter: "Settings", title: "Settings", say: "In Settings, you can change your admin name, email and password. Use a strong password that you don't use anywhere else.",
    act: async () => { await nav("Settings"); } },
  { title: "You're all set", say: "When you're done, use View store to see your changes, and Log out from the menu. That's it. You're ready to run your shop!",
    act: async () => { await spot(p.locator("aside").first().getByRole("link", { name: "View store" }), 1600); await spot(p.locator("aside").first().getByRole("button", { name: "Log out" }), 1400); } },
];

/* =====================================================================
   1. Voice-over: one WAV per scene, made with the Windows speech engine.
   ===================================================================== */
const PS = `
param([string]$json, [string]$outDir, [string]$voice)
$ErrorActionPreference = "Stop"
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media,ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, [Type]$t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(); $task.Result }
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like "*$voice*" } | Select-Object -First 1
if (-not $v) { throw "Voice '$voice' is not installed." }
$synth.Voice = $v
$lines = Get-Content -Raw -Encoding UTF8 $json | ConvertFrom-Json
$i = 0
foreach ($line in $lines) {
  $stream = Await ($synth.SynthesizeTextToStreamAsync($line)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
  $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
  $n = Await ($reader.LoadAsync([uint32]$stream.Size)) ([uint32])
  $bytes = New-Object byte[] $n; $reader.ReadBytes($bytes)
  [IO.File]::WriteAllBytes((Join-Path $outDir ("line-{0:D2}.wav" -f $i)), $bytes)
  $i++
}
`;

function readWav(file) {
  const b = fs.readFileSync(file);
  let off = 12, fmt, data;
  while (off + 8 <= b.length) {
    const id = b.toString("ascii", off, off + 4), size = b.readUInt32LE(off + 4);
    if (id === "fmt ") fmt = { channels: b.readUInt16LE(off + 10), rate: b.readUInt32LE(off + 12), bits: b.readUInt16LE(off + 22) };
    if (id === "data") data = b.subarray(off + 8, off + 8 + size);
    off += 8 + size + (size % 2);
  }
  if (!fmt || !data || fmt.bits !== 16) throw new Error(`Unsupported WAV: ${file}`);
  return { ...fmt, data, seconds: data.length / (fmt.rate * fmt.channels * 2) };
}

console.log(`Making the voice-over (${VOICE})…`);
fs.writeFileSync(path.join(TMP, "lines.json"), JSON.stringify(SCENES.map((s) => s.say)), "utf8");
fs.writeFileSync(path.join(TMP, "tts.ps1"), "\uFEFF" + PS, "utf8");
execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(TMP, "tts.ps1"), path.join(TMP, "lines.json"), TMP, VOICE], { stdio: "inherit" });
const clips = SCENES.map((_, i) => readWav(path.join(TMP, `line-${String(i).padStart(2, "0")}.wav`)));

/* =====================================================================
   2. Temporary sample data + a temporary admin login.
   ===================================================================== */
const sql = postgres(DATABASE_URL, { max: 2, onnotice: () => {} });
const SAMPLE_CUSTOMERS = [["Riya Menon", "riya.tutorial@example.com"], ["Arjun Nair", "arjun.tutorial@example.com"]];
async function cleanup() {
  await sql`delete from orders where id like 'TUT-%'`;
  await sql`delete from returns where id like 'RET-TUT%'`;
  await sql`delete from enquiries where id like 'enq-tut-%'`;
  await sql`delete from prebookings where id like 'PB-TUT%'`;
  await sql`delete from users where email = ${TEMP_ADMIN} or email in ${sql(SAMPLE_CUSTOMERS.map((c) => c[1]))}`;
}
async function seed() {
  await cleanup();
  const day = (n) => new Date(Date.now() - n * 864e5);
  const addr = (name, city, state, postcode) => ({ name, phone: "+91 98470 00000", line1: "12 Temple Road", line2: "", city, state, postcode, country: "India" });
  const order = (id, n, name, email, items, pay, status, city = "Kochi", state = "Kerala", pc = "682011") => {
    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    const shipping = subtotal >= 999 ? 0 : 49;
    return { id, createdAt: day(n).toISOString(), email, items, subtotal, discount: 0, shipping, total: subtotal + shipping, currency: "INR", paymentMethod: pay, shippingMethod: "Standard (India Post / courier) (3–6 business days)", address: addr(name, city, state, pc), status };
  };
  const orders = [
    order("TUT-7QK2M41", 0, "Riya Menon", "riya.tutorial@example.com", [{ id: "004", title: "Chemmeen", qty: 1, price: 260 }, { id: "019", title: "Matilda", qty: 1, price: 350 }], "Card (test)", "Placed"),
    order("TUT-6PX9D22", 2, "Arjun Nair", "arjun.tutorial@example.com", [{ id: "001", title: "Randamoozham (The Second Turn)", qty: 2, price: 450 }], "UPI (test)", "Shipped", "Thrissur", "Kerala", "680001"),
    order("TUT-5MZ3H87", 5, "Meera Pillai", "meera.tutorial@example.com", [{ id: "015", title: "Atomic Habits", qty: 1, price: 599 }, { id: "014", title: "Ikigai", qty: 1, price: 399 }], "Cash on delivery", "Delivered", "Bengaluru", "Karnataka", "560001"),
    order("TUT-4LN8B10", 9, "Riya Menon", "riya.tutorial@example.com", [{ id: "002", title: "Goat Days", qty: 1, price: 399 }], "Razorpay (test)", "Delivered"),
    order("TUT-3AB7C55", 38, "Arjun Nair", "arjun.tutorial@example.com", [{ id: "022", title: "Wings of Fire", qty: 3, price: 350 }], "UPI (test)", "Delivered"),
    order("TUT-2CD4E66", 70, "Meera Pillai", "meera.tutorial@example.com", [{ id: "005", title: "The God of Small Things", qty: 2, price: 399 }], "Card (test)", "Delivered"),
    order("TUT-1EF2G77", 100, "Riya Menon", "riya.tutorial@example.com", [{ id: "015", title: "Atomic Habits", qty: 1, price: 599 }], "Card (test)", "Delivered"),
  ];
  for (const o of orders) await sql`insert into orders (id, email, status, total, data, created_at) values (${o.id}, ${o.email}, ${o.status}, ${o.total}, ${sql.json(o)}, ${new Date(o.createdAt)})`;
  const ret = { id: "RET-TUT1", orderId: "TUT-4LN8B10", email: "riya.tutorial@example.com", reason: "The cover arrived bent at the corner.", status: "Requested", createdAt: day(1).toISOString() };
  await sql`insert into returns (id, order_id, email, status, data) values (${ret.id}, ${ret.orderId}, ${ret.email}, ${ret.status}, ${sql.json(ret)})`;
  const enq = { id: "enq-tut-1", name: "Sneha Varghese", email: "sneha.tutorial@example.com", topic: "Bulk order", message: "Hello! Our book club has 15 members. Do you offer a discount if we order 15 copies of Chemmeen together?", status: "New", createdAt: day(0).toISOString() };
  await sql`insert into enquiries (id, status, data) values (${enq.id}, ${enq.status}, ${sql.json(enq)})`;
  const pbs = [
    { id: "PB-TUT1", type: "featured", name: "Anitha Joseph", email: "anitha.tutorial@example.com", phone: "+91 98470 11111", books: [{ title: "The Discovery of India", author: "Jawaharlal Nehru", qty: 2 }], quantity: 2, status: "New", createdAt: day(0).toISOString() },
    { id: "PB-TUT2", type: "general", name: "Vivek Das", email: "vivek.tutorial@example.com", books: [{ title: "Aarachar", author: "K. R. Meera", qty: 1 }, { title: "Balyakalasakhi", qty: 1 }], quantity: 2, notes: "Paperback please.", status: "New", createdAt: day(1).toISOString() },
  ];
  for (const b of pbs) await sql`insert into prebookings (id, type, email, status, data) values (${b.id}, ${b.type}, ${b.email}, ${b.status}, ${sql.json(b)})`;
  const junk = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);
  for (const [name, email] of SAMPLE_CUSTOMERS) await sql`insert into users (email, name, password_hash, role) values (${email}, ${name}, ${junk}, 'customer')`;
  await sql`insert into users (email, name, password_hash, role) values (${TEMP_ADMIN}, 'Anju', ${await bcrypt.hash(TEMP_PASS, 10)}, 'admin')`;
}

/* =====================================================================
   3. Overlays injected into every page: cursor, captions, title card, and
      a tiny 6-bit marker strip so each scene can be found in the video.
   ===================================================================== */
const OVERLAY = () => {
  try { if (!localStorage.getItem("tales-by-anju")) localStorage.setItem("tales-by-anju", JSON.stringify({ state: { cookieConsent: "accepted" }, version: 2 })); } catch {}
  const css = `
    nextjs-portal{display:none!important}
    #tut-cursor{position:fixed;z-index:2147483647;width:22px;height:22px;margin:-3px 0 0 -3px;pointer-events:none;transition:transform .12s}
    #tut-cursor.down{transform:scale(.8)}
    .tut-ripple{position:fixed;z-index:2147483646;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #D4A24C;pointer-events:none;animation:tutr .55s ease-out forwards}
    @keyframes tutr{from{transform:scale(.3);opacity:1}to{transform:scale(1.4);opacity:0}}
    #tut-cap{pointer-events:none;position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483645;max-width:900px;width:calc(100% - 80px);background:rgba(43,27,20,.94);color:#FBF3EA;border-radius:18px;padding:14px 22px;font:500 17px/1.45 Montserrat,system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.35)}
    #tut-cap b{display:block;color:#EBCB8B;font-size:12px;letter-spacing:.14em;text-transform:uppercase;margin-bottom:3px}
    #tut-title{pointer-events:none;position:fixed;inset:0;z-index:2147483644;display:grid;place-items:center;background:#2B1B14;color:#FBF3EA;text-align:center;font-family:Montserrat,system-ui,sans-serif}
    #tut-title h1{font-size:44px;margin:0 0 10px;font-weight:700}#tut-title p{font-size:20px;color:#EBCB8B;margin:0}
    #tut-mark{position:fixed;left:0;bottom:0;display:flex;z-index:2147483647;pointer-events:none}
    #tut-mark i{display:block;width:8px;height:8px;background:#000}
    .tut-spot{outline:3px solid #D4A24C!important;outline-offset:4px!important;border-radius:22px}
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
    const m = document.createElement("div"); m.id = "tut-mark"; m.innerHTML = "<i></i>".repeat(6); document.body.appendChild(m);
    if (window.__lastMark) window.__mark(window.__lastMark);
  };
  window.__cap = (title, text) => {
    let el = document.getElementById("tut-cap");
    if (!text) { el?.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "tut-cap"; document.body.appendChild(el); }
    el.innerHTML = `<b>${title}</b>${text}`;
  };
  window.__mark = (n) => { window.__lastMark = n; document.querySelectorAll("#tut-mark i").forEach((el, i) => { el.style.background = (n >> i) & 1 ? "#fff" : "#000"; }); };
  window.__title = (h, sub) => { document.getElementById("tut-title")?.remove(); if (!h) return; const d = document.createElement("div"); d.id = "tut-title"; d.innerHTML = `<div><h1>${h}</h1><p>${sub}</p></div>`; document.body.appendChild(d); };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", add); else add();
};

/* =====================================================================
   4. Record.
   ===================================================================== */
const browser = await chromium.launch({ executablePath: CHROME });
const wallStarts = [];
const rawPath = path.join(OUT, "_raw-tutorial.webm");
const chapters = [];
try {
  console.log("Adding temporary sample data…");
  await seed();
  const ctx = await browser.newContext({ viewport: SIZE, recordVideo: { dir: TMP, size: SIZE } });
  await ctx.addInitScript(OVERLAY);
  p = await ctx.newPage();
  await p.goto(B + "/login?next=/admin", { waitUntil: "networkidle" });
  await wait(1200);
  await p.mouse.move(mx, my);
  const t0 = Date.now();

  console.log("Recording…");
  for (const [i, s] of SCENES.entries()) {
    const start = Date.now();
    wallStarts.push((start - t0) / 1000);
    if (s.chapter) chapters.push({ label: s.chapter, scene: i });
    await p.evaluate((n) => window.__mark(n), i + 1);
    await p.evaluate(([a, b]) => window.__cap(a, b), [s.title === "intro" ? "" : s.title, s.title === "intro" ? "" : s.say]);
    await s.act();
    if (i === 0) { await wait(700); await p.screenshot({ path: path.join(OUT, "poster.jpg"), type: "jpeg", quality: 85 }); }
    const left = start + clips[i].seconds * 1000 + 550 - Date.now();
    if (left > 0) await wait(left);
  }
  await p.evaluate(() => { window.__cap("", ""); window.__title("You're ready!", "Open this tutorial any time from the “Watch” card in the menu."); });
  await wait(2500);
  const video = p.video();
  await ctx.close();
  await video.saveAs(rawPath);
} finally {
  console.log("Removing the temporary sample data…");
  await cleanup().catch((e) => console.error("Cleanup failed, remove rows starting with TUT- by hand:", e));
  await sql.end();
}

/* =====================================================================
   5. Find each scene in the video (marker strip), build the voice track, mux.
   ===================================================================== */
console.log("Lining up the voice with the video…");
const probe = await browser.newPage();
await probe.goto(`${B}/tutorial/_raw-tutorial.webm?v=${Date.now()}`, { waitUntil: "load" });
await probe.waitForTimeout(500);
const { duration, found } = await probe.evaluate(async (n) => {
  const v = document.querySelector("video");
  await new Promise((r) => (v.readyState >= 1 ? r() : (v.onloadedmetadata = r)));
  // Some recordings report Infinity until the end has been seeked once.
  if (!Number.isFinite(v.duration)) await new Promise((r) => { v.ondurationchange = () => Number.isFinite(v.duration) && r(); v.currentTime = 1e7; });
  const cv = document.createElement("canvas"); cv.width = v.videoWidth; cv.height = v.videoHeight;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  const first = new Array(n + 1).fill(null);
  let last = 0;
  for (let t = 0; t < v.duration; t += 0.1) {
    await new Promise((r) => { v.onseeked = r; v.currentTime = t; });
    ctx.drawImage(v, 0, 0);
    const px = ctx.getImageData(0, cv.height - 8, 48, 8).data;
    let val = 0;
    for (let b = 0; b < 6; b++) { const i = (4 * 48 + (b * 8 + 4)) * 4; if (px[i] + px[i + 1] + px[i + 2] > 384) val |= 1 << b; }
    if (val > last && val <= n && first[val] === null) { first[val] = t; last = val; }
  }
  return { duration: v.duration, found: first.slice(1) };
}, SCENES.length);
await browser.close();

const k = duration / (wallStarts.at(-1) + clips.at(-1).seconds + 3.5);
const starts = SCENES.map((_, i) => found[i] ?? wallStarts[i] * k);
const missing = found.filter((x) => x === null).length;
if (missing) console.warn(`  ${missing} scene marker(s) not found; used timing estimates for those.`);

const { rate, channels } = clips[0];
const total = Buffer.alloc(Math.ceil(duration * rate) * channels * 2);
starts.forEach((s, i) => {
  const at = Math.max(0, Math.round(s * rate)) * channels * 2;
  if (at < total.length) clips[i].data.copy(total, at, 0, Math.min(clips[i].data.length, total.length - at));
});
const header = Buffer.alloc(44);
header.write("RIFF", 0); header.writeUInt32LE(36 + total.length, 4); header.write("WAVE", 8); header.write("fmt ", 12);
header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(channels, 22); header.writeUInt32LE(rate, 24);
header.writeUInt32LE(rate * channels * 2, 28); header.writeUInt16LE(channels * 2, 32); header.writeUInt16LE(16, 34); header.write("data", 36); header.writeUInt32LE(total.length, 40);
const voicePath = path.join(TMP, "voice.wav");
fs.writeFileSync(voicePath, Buffer.concat([header, total]));

const finalPath = path.join(OUT, "admin-tutorial.webm");
execFileSync(ffmpegPath(), ["-y", "-loglevel", "error", "-i", rawPath, "-i", voicePath, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "libopus", "-b:a", "64k", finalPath], { stdio: "inherit" });
fs.rmSync(rawPath, { force: true });
fs.rmSync(TMP, { recursive: true, force: true });

const out = chapters.map((c) => ({ label: c.label, t: Math.max(0, Math.round((starts[c.scene] - 0.2) * 10) / 10) }));
fs.writeFileSync(path.join(root, "src", "components", "admin", "tutorialChapters.json"), JSON.stringify({ duration: Math.round(duration), chapters: out }, null, 2) + "\n");
console.log(`Recorded ${Math.round(duration)}s with voice-over, ${out.length} chapters → public/tutorial/admin-tutorial.webm`);
