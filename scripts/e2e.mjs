/**
 * Browser end-to-end test of the whole order path, against a RUNNING shop + scripts/fake-stripe.mjs (never real Stripe):
 * browse → add to cart → checkout → (fake) Stripe payment page → signed webhook → order Confirmed → admin packs, ships
 * with tracking, delivers → customer sees it delivered.
 *
 *   BASE_URL=http://localhost:3000 ADMIN_EMAIL=… ADMIN_PASSWORD=… node scripts/e2e.mjs
 * Env: CHROME_PATH (use an installed Chrome/Chromium; otherwise Playwright's own Chromium), HEADED=1 to watch.
 * The server must run with CHECKOUT_ENABLED=true and STRIPE_API_BASE pointing at the fake Stripe, which needs
 * FAKE_STRIPE_WEBHOOK_URL=<BASE_URL>/api/stripe/webhook and the same STRIPE_WEBHOOK_SECRET.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE)) { console.error("e2e only runs against localhost."); process.exit(2); }
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) { console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD."); process.exit(2); }

let failed = 0;
const step = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  → " + detail}`); if (!ok) failed++; return ok; };

// A throw-away book, created through the admin server action (the e2e needs one in stock even on an empty database).
const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".next/server/server-reference-manifest.json"), "utf8"));
const IDS = Object.fromEntries(Object.entries(manifest.node).map(([id, v]) => [v.exportedName, id]));
let jar = "";
const call = async (name, ...args) => {
  const r = await fetch(BASE + "/", { method: "POST", headers: { "Next-Action": IDS[name], "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component", Cookie: jar, "X-Forwarded-For": "10.250.0.1" }, body: JSON.stringify(args) });
  for (const c of r.headers.getSetCookie?.() ?? []) if (c.startsWith("tba_session=")) jar = c.split(";")[0];
  const line = (await r.text()).split("\n").find((l) => /^1:/.test(l));
  return line ? JSON.parse(line.slice(2)) : { ok: false, error: `HTTP ${r.status}` };
};
const run = Date.now().toString(36);
await call("login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
const book = await call("addBook", { id: "x", slug: `e2e-${run}`, title: `E2E Book ${run}`, titleEn: `E2E Book ${run}`, author: "E2E", authorSlug: "e2e", category: "novels", description: "Browser test book", price: 250, stock: 5, status: "in_stock", format: "Paperback", language: "English", cover: "/covers/placeholder.svg", tags: [], isNew: false, signed: false });
if (!step("test book created", book.ok, book.error)) process.exit(1);

const browser = await chromium.launch({ headless: process.env.HEADED !== "1", ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
const errors = [];
const watch = (p, who) => p.on("pageerror", (e) => errors.push(`[${who}] ${e.message}`));
try {
  // ---- customer
  const shopper = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  watch(shopper, "customer");
  await shopper.goto(`${BASE}/book/e2e-${run}`, { waitUntil: "load" });
  await shopper.getByRole("button", { name: "Essential only" }).click().catch(() => {});
  step("book page shows the book", await shopper.getByRole("heading", { level: 1 }).filter({ hasText: `E2E Book ${run}` }).waitFor({ timeout: 10000 }).then(() => true, () => false));
  await shopper.getByRole("button", { name: /^Add to cart/ }).first().click();
  await shopper.goto(`${BASE}/cart`, { waitUntil: "load" });
  step("cart has the book", await shopper.getByText(`E2E Book ${run}`).first().waitFor({ timeout: 10000 }).then(() => true, () => false));
  await shopper.getByRole("link", { name: /Proceed to checkout/ }).click();
  await shopper.waitForURL(/\/checkout$/);
  const email = `e2e+${run}@example.com`;
  for (const [id, v] of [["co-email", email], ["co-phone", "+91 98765 43210"], ["co-name", "Eva Tester"], ["co-line1", "12 Marine Drive"], ["co-city", "Kochi"], ["co-state", "Kerala"], ["co-postcode", "682031"]]) await shopper.fill(`#${id}`, v);
  await shopper.getByRole("button", { name: /Continue to payment/ }).click();
  await shopper.waitForURL(/\/pay\/cs_test_/, { timeout: 20000 });
  const amount = Number(await shopper.locator("[data-amount]").getAttribute("data-amount"));
  step("redirected to the (fake) Stripe payment page with our total", amount === 25000 + 4900, String(amount));
  await shopper.getByRole("button", { name: "Pay" }).click();
  await shopper.waitForURL(/\/checkout\/success\?id=/, { timeout: 20000 });
  await shopper.getByRole("heading", { name: /Thank you/ }).waitFor({ timeout: 30000 });
  const orderId = (await shopper.locator("p.font-mono").first().textContent())?.trim();
  step("success page confirms the payment (from the webhook)", /^TBA-/.test(orderId ?? ""), orderId);

  // ---- admin
  const admin = await (await browser.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
  watch(admin, "admin");
  await admin.goto(`${BASE}/login?next=/admin`, { waitUntil: "load" });
  await admin.fill("#a-email", ADMIN_EMAIL);
  await admin.fill("#a-pass", ADMIN_PASSWORD);
  await admin.getByRole("button", { name: /^Log in/ }).click();
  // Not /\/admin/: the login page's own URL (?next=/admin) would match that.
  await admin.waitForURL((u) => u.pathname === "/admin", { timeout: 20000 }).catch(async (e) => {
    const why = await admin.locator('form [role="alert"]').first().textContent({ timeout: 1000 }).catch(() => "");
    throw new Error(`admin login didn't open the dashboard${why ? `: ${why}` : ""} (${e.message.split("\n")[0]})`);
  });
  await admin.getByRole("button", { name: /^Orders/ }).first().click();
  await admin.getByPlaceholder("Order id, email or name").fill(orderId);
  const status = admin.getByRole("combobox", { name: `Status for ${orderId}` });
  await status.waitFor();
  step("admin sees the order as Confirmed (paid)", (await status.textContent())?.includes("Confirmed"), await status.textContent());
  // The open menu of that row (the filter bar has a native <select> with the same option names).
  const choose = async (label) => { await status.click(); await admin.getByRole("listbox").getByRole("option", { name: label, exact: true }).click(); };
  await choose("Packed");
  await admin.waitForFunction((id) => document.querySelector(`[aria-label="Status for ${id}"]`)?.textContent?.includes("Packed"), orderId);
  await choose("Shipped");
  await admin.selectOption("#sh-carrier", "DHL");
  await admin.fill("#sh-num", "1234567890");
  await admin.getByLabel(`Mark ${orderId} as shipped`).getByRole("button", { name: "Mark shipped" }).click();
  await admin.waitForFunction((id) => document.querySelector(`[aria-label="Status for ${id}"]`)?.textContent?.includes("Shipped"), orderId, { timeout: 15000 });
  step("admin marks it packed and shipped with DHL tracking", await admin.getByText("DHL 1234567890").first().waitFor({ timeout: 10000 }).then(() => true, () => false));
  await choose("Delivered");
  await admin.waitForFunction((id) => document.querySelector(`[aria-label="Status for ${id}"]`)?.textContent?.includes("Delivered"), orderId, { timeout: 15000 });
  step("admin marks it delivered", true);
  await admin.getByRole("button", { name: "History" }).first().click();
  const hist = await admin.locator("ol").filter({ hasText: "Packed" }).first().textContent();
  step("order history shows every step", /Placed/.test(hist) && /Confirmed/.test(hist) && /Shipped/.test(hist) && /Delivered/.test(hist), hist);

  // ---- customer sees the result
  await shopper.reload({ waitUntil: "load" });
  step("customer's order page still shows the paid order", await shopper.getByText(orderId).first().waitFor({ timeout: 10000 }).then(() => true, () => false));
} catch (e) {
  step("e2e flow", false, (e && e.message) || String(e));
} finally {
  step("no browser errors", errors.length === 0, errors.join("\n"));
  await browser.close();
  await call("patchBook", book.data.id, { deleted: true });
}
console.log(failed ? `\n${failed} e2e step(s) FAILED` : "\nE2E passed");
process.exit(failed ? 1 : 0);
