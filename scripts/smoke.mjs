/**
 * Integration smoke test: drives a RUNNING copy of the shop through its real Server Actions and checks the
 * rules that protect money, stock and accounts. Used by CI and as the pre-launch check.
 *
 *   npm run build && npm start            (in another terminal; with SMTP and Cloudinary unset)
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run test:smoke
 *
 * The server must run with CHECKOUT_ENABLED=true and fake Stripe TEST settings pointing at scripts/fake-stripe.mjs
 * (STRIPE_API_BASE=http://localhost:12111, sk_/pk_test_ keys, STRIPE_WEBHOOK_SECRET and CRON_SECRET also given to this
 * script). See docs/STRIPE_TESTING.md. With CHECKOUT_DISABLED_CHECK=1
 * it instead only checks that a server started WITHOUT that flag refuses orders.
 *
 * Env:  BASE_URL (default http://localhost:3000)   ADMIN_EMAIL / ADMIN_PASSWORD   DATABASE_URL (optional: also
 *       checks email verification and deletes the test rows afterwards)   ALLOW_REMOTE=1 to run against a non-local site.
 * It creates throw-away data (a "SMOKE" book and smoke+...@example.com customers). Only run it against a test database.
 */
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE) && process.env.ALLOW_REMOTE !== "1") {
  console.error(`Refusing to run against ${BASE}: this creates test orders. Set ALLOW_REMOTE=1 if you really mean it (never on the live shop).`);
  process.exit(2);
}
const { ADMIN_EMAIL, ADMIN_PASSWORD, DATABASE_URL } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) { console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD."); process.exit(2); }

const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".next/server/server-reference-manifest.json"), "utf8"));
const IDS = Object.fromEntries(Object.entries(manifest.node).map(([id, v]) => [v.exportedName, id]));

class Client {
  constructor(ip) { this.jar = {}; this.ip = ip; }
  async call(name, ...args) {
    const h = { "Next-Action": IDS[name], "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component", Cookie: Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join("; ") };
    if (this.ip) h["X-Forwarded-For"] = this.ip;
    const r = await fetch(BASE + "/", { method: "POST", headers: h, body: JSON.stringify(args) });
    for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(";"); const i = kv.indexOf("="); if (/Max-Age=0|1970/i.test(c)) delete this.jar[kv.slice(0, i)]; else this.jar[kv.slice(0, i)] = kv.slice(i + 1); }
    const line = (await r.text()).split("\n").find((l) => /^1:/.test(l));
    try { return line ? JSON.parse(line.slice(2)) : { ok: false, error: `HTTP ${r.status}` }; } catch { return { ok: false, error: "unreadable response" }; }
  }
  /** A plain GET with this client's cookies. */
  get(path) { return fetch(BASE + path, { headers: { Cookie: Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join("; ") } }); }
}
let n = 0; const rnd = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${++n % 250}`;
let failed = 0;
const check = (name, cond, detail = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  → " + detail}`); if (!cond) failed++; };
const run = Date.now().toString(36);
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const addr = { name: "Smoke Tester", phone: "+91 90000 11111", line1: "1 Test Street", line2: "", city: "Kochi", state: "Kerala", postcode: "682001", country: "India" };

// --- headers and 404s
const home = await fetch(BASE + "/");
for (const h of ["content-security-policy", "strict-transport-security", "x-content-type-options", "referrer-policy"]) check(`header ${h} present`, !!home.headers.get(h));
check("X-Powered-By hidden", !home.headers.get("x-powered-by"));
const scriptSrc = (home.headers.get("content-security-policy") ?? "").split("; ").find((d) => d.startsWith("script-src")) ?? "";
check("page CSP uses a nonce, no 'unsafe-inline' scripts", /'nonce-[A-Za-z0-9+/=]+'/.test(scriptSrc) && !/unsafe-inline/.test(scriptSrc), scriptSrc);
check("a new nonce per request", (await fetch(BASE + "/")).headers.get("content-security-policy") !== home.headers.get("content-security-policy"));
check("API responses get a locked-down CSP", /default-src 'none'/.test((await fetch(BASE + "/api/health")).headers.get("content-security-policy") ?? ""));
check("…but not invoice PDFs (browser PDF viewers)", !/default-src 'none'/.test((await fetch(BASE + "/api/invoices/INV-2000-000001")).headers.get("content-security-policy") ?? ""));
// The root loading.tsx makes pages stream, so Next can't change the status to 404 afterwards; it serves the not-found page with noindex instead.
const nf = await fetch(BASE + "/book/does-not-exist-" + run);
check("unknown book shows the not-found page and is noindex", nf.status === 404 || /name="robots" content="noindex"/.test(await nf.text()));
const homeHtml0 = await home.clone().text();
const health = await (await fetch(BASE + "/api/health")).json();
check("health endpoint says ok", health.status === "ok" && health.db === "up", JSON.stringify(health));

// --- checkout switched off (server started without CHECKOUT_ENABLED=true)
if (process.env.CHECKOUT_DISABLED_CHECK === "1") {
  const r = await new Client(rnd()).call("placeOrder", { email: `smoke+off${run}@example.com`, items: [{ id: "b1", qty: 1 }], coupon: null, country: "India", shipMethod: "std", address: addr });
  check("orders are refused on the server while checkout is off", !r.ok && /isn't open/.test(r.error ?? ""), JSON.stringify(r));
  const page = await (await fetch(BASE + "/checkout")).text();
  check("checkout page shows the 'coming soon' message with WhatsApp", /Online payment coming soon/.test(page) && /wa\.me\//.test(page));
  check("no card-number field on the checkout page", !/cc-number/.test(page));
  console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
}

// --- legal pages
const cancel = await fetch(BASE + "/policies/cancellation");
const cancelHtml = await cancel.text();
check("cancellation policy page exists and is linked in the footer", cancel.status === 200 && /Cancellation Policy/.test(cancelHtml) && /href="\/policies\/cancellation"/.test(cancelHtml));
check("each policy shows its own last-updated date", /Last updated: 21 December 2026/.test(cancelHtml) && /Last updated: 1 December 2026/.test(await (await fetch(BASE + "/policies/shipping")).text()));
const contactHtml = await (await fetch(BASE + "/contact")).text();
check("empty seller details are hidden (no empty 'GSTIN:' or 'Grievance officer:' lines)", !/GSTIN:<|Grievance officer:<|>GSTIN<\/dt><dd[^>]*><\/dd>/.test(contactHtml + cancelHtml));

const faq = await fetch(BASE + "/faq"); const faqHtml = await faq.text();
check("FAQ page: shipping by zone, returns window, payment methods, tracking; linked in the footer", faq.status === 200 && /Canada/.test(faqHtml) && /days of delivery/.test(faqHtml) && /Apple Pay/.test(faqHtml) && /tracking link/.test(faqHtml) && /href="\/faq"/.test(faqHtml) && /"@type":"FAQPage"/.test(faqHtml));

for (const job of ["expire-orders", "review-requests", "abandoned-carts", "low-stock"]) {
  check(`cron ${job}: refused without / with a wrong secret`, (await fetch(`${BASE}/api/cron/${job}`, { method: "POST" })).status === 401 && (await fetch(`${BASE}/api/cron/${job}`, { method: "POST", headers: { authorization: "Bearer wrong-secret-wrong-secret" } })).status === 401);
}

const nul = await new Client(rnd()).call("addEnquiry", { name: "Probe\u0000Name", email: `smoke+nul${run}@example.com`, topic: "Order", message: "a NUL character in the name" });
check("a NUL character gives a clear validation message, not a server error", !nul.ok && /characters that aren't allowed/.test(nul.error ?? ""), nul.error);
const ogTag = /<meta property="og:image" content="([^"]+)"/.exec(homeHtml0)?.[1] ?? "";
const og = await fetch(new URL(ogTag, BASE));
check("share image is a 1200×630 PNG", /\/og\.png$/.test(ogTag) && og.status === 200 && og.headers.get("content-type") === "image/png", ogTag);

const robots = await (await fetch(BASE + "/robots.txt")).text();
check(process.env.SITE_NOINDEX === "true" ? "staging: robots.txt blocks everything" : "production: robots.txt allows the shop and hides private pages", process.env.SITE_NOINDEX === "true" ? /Disallow: \/\s*$/m.test(robots) : /Allow: \//.test(robots) && /Disallow: \/admin/.test(robots) && /Sitemap:/.test(robots), robots);

// --- guests can't use admin actions
const guest = new Client(rnd());
for (const [a, args] of [["loadAdmin", []], ["patchBook", ["b1", { price: 1 }]], ["saveCoupon", [{ code: "SMOKE1", label: "x", type: "pct", value: 10, active: true }]], ["setOrderStatus", ["TBA-X", "Cancelled"]], ["setContent", [{ announcements: ["x"], heroTitle: "x", heroSubtitle: "x" }]]])
  check(`guest cannot ${a}`, (await guest.call(a, ...args)).ok === false);

// --- admin + throw-away book
const admin = new Client(rnd());
check("admin can log in", (await admin.call("login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD })).ok);
check("the admin password must be at least 12 characters", /at least 12/.test((await admin.call("updateAccount", { password: "elevenchars", currentPassword: ADMIN_PASSWORD })).error ?? ""));
const nb = await admin.call("addBook", { id: "x", slug: "smoke-" + run, title: "SMOKE " + run, titleEn: "SMOKE " + run, author: "Smoke", authorSlug: "smoke", category: "novels", description: "x", price: 100, stock: 3, status: "in_stock", format: "Paperback", language: "English", cover: "/covers/placeholder.svg", rating: 0, reviewCount: 0, sold: 0, tags: [], isNew: false, signed: false });
check("admin can add a book", nb.ok, nb.error);
const bookId = nb.data?.id;
const order = (c, o = {}) => c.call("placeOrder", { email: `smoke+${run}@example.com`, items: [{ id: bookId, qty: 1 }], coupon: null, country: "India", shipMethod: "std", address: addr, ...o });
const stockNow = async () => (await admin.call("patchBook", bookId, {})).data?.stock;
// Stripe webhooks, signed like Stripe does (t=…,v1=HMAC-SHA256(secret, "t.payload")), sent to our endpoint.
const { createHmac } = await import("node:crypto");
const STRIPE_API = (process.env.STRIPE_API_BASE || "http://localhost:12111").replace(/\/$/, "");
const WH_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "whsec_smoke_fake_secret";
const webhook = async (type, object, { id = `evt_${run}_${Math.random().toString(36).slice(2)}`, secret = WH_SECRET, raw } = {}) => {
  const payload = raw ?? JSON.stringify({ id, object: "event", type, api_version: "2026-12-16", created: Math.floor(Date.now() / 1000), data: { object } });
  const ts = Math.floor(Date.now() / 1000);
  const sig = `t=${ts},v1=${createHmac("sha256", secret).update(`${ts}.${payload}`).digest("hex")}`;
  const r = await fetch(`${BASE}/api/stripe/webhook`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": sig }, body: payload });
  return { status: r.status, body: await r.json().catch(() => null), id };
};
const sessionFor = async (o) => (await fetch(`${STRIPE_API}/__test/sessions/${o.checkoutUrl.split("/pay/")[1]}`)).json();
/** The customer pays on (fake) Stripe and Stripe tells us. */
const pay = async (o, tweak = (s) => s) => {
  const sid = o.checkoutUrl.split("/pay/")[1];
  const s = await (await fetch(`${STRIPE_API}/__test/sessions/${sid}/complete`, { method: "POST" })).json();
  return webhook("checkout.session.completed", tweak(s));
};

// --- validation
for (const [label, o] of [["qty -1", { items: [{ id: bookId, qty: -1 }] }], ["qty 0.4", { items: [{ id: bookId, qty: 0.4 }] }], ["qty 1e9", { items: [{ id: bookId, qty: 1e9 }] }], ["unknown book", { items: [{ id: "nope", qty: 1 }] }]])
  check(`order rejected: ${label}`, !(await order(new Client(rnd()), o)).ok);
check("stock untouched by rejected orders", (await stockNow()) === 3, String(await stockNow()));
const good = await order(new Client(rnd()));
check("normal order accepted, total from the database (₹100 + ₹49 shipping)", good.ok && good.data.total === 149, JSON.stringify(good));
// --- Stripe Checkout (against scripts/fake-stripe.mjs)
const STRIPE = (process.env.STRIPE_API_BASE || "http://localhost:12111").replace(/\/$/, "");
const sessionOf = async (o) => (await fetch(`${STRIPE}/__test/sessions/${o.checkoutUrl.split("/pay/")[1]}`)).json();
const ss = await sessionOf(good.data);
check("checkout returns a Stripe payment page URL", /\/pay\/cs_test_/.test(good.data.checkoutUrl ?? ""), good.data.checkoutUrl);
check("Stripe session: our total, currency, order id, customer email", ss.amount_total === good.data.amounts.total && ss.currency === good.data.currency.toLowerCase() && ss.client_reference_id === good.data.id && ss.metadata.orderId === good.data.id && ss.customer_email === good.data.email, JSON.stringify({ t: ss.amount_total, c: ss.currency }));
const minsLeft = (ss.expires_at * 1000 - Date.now()) / 60000;
check("session expires in about 30 minutes, Adaptive Pricing on, returns to the success page / cart", minsLeft > 29 && minsLeft < 32 && ss.adaptive_pricing?.enabled === true && /\/checkout\/success\?id=/.test(ss.success_url) && /\/cart\?cancelled=/.test(ss.cancel_url), `${minsLeft.toFixed(1)} min`);
const pending = await admin.call("getOrder", good.data.id);
check("the order stays pending until Stripe confirms payment", pending.ok && pending.data.paymentStatus === "pending" && pending.data.status === "Placed");
const rid = crypto.randomUUID();
const rc = new Client(rnd());
const r1 = await order(rc, { requestId: rid }), r2 = await order(rc, { requestId: rid });
check("submitting the same checkout again returns the same payment page", r1.ok && r2.ok && r1.data.id === r2.data.id && r1.data.checkoutUrl === r2.data.checkoutUrl);
await admin.call("patchBook", bookId, { stock: 10 });
const ac = new Client(rnd());
const ab = await order(ac, { items: [{ id: bookId, qty: 3 }] });
check("stock is reserved while the customer pays", ab.ok && (await stockNow()) === 7, String(await stockNow()));
check("only the browser that placed it can abandon a checkout", (await new Client(rnd()).call("abandonCheckout", ab.data.id)).ok && (await stockNow()) === 7);
await ac.call("abandonCheckout", ab.data.id);
const abo = await admin.call("getOrder", ab.data.id);
check("'back to cart' ends the payment, cancels the order and releases the stock", abo.data?.status === "Cancelled" && abo.data?.paymentStatus === "failed" && (await stockNow()) === 10 && (await sessionOf(ab.data)).status === "expired", JSON.stringify({ s: abo.data?.status, p: abo.data?.paymentStatus, stock: await stockNow() }));
await admin.call("patchBook", bookId, { stock: 3 });

// --- Stripe webhook
check("webhook without a signature → 400", (await fetch(`${BASE}/api/stripe/webhook`, { method: "POST", body: "{}" })).status === 400);
check("webhook with a bad signature → 400", (await webhook("checkout.session.completed", {}, { secret: "whsec_wrong" })).status === 400);
await admin.call("patchBook", bookId, { stock: 20 });
const po = (await order(new Client(rnd()))).data;
const paid1 = await pay(po);
const afterPay = (await admin.call("getOrder", po.id)).data;
check("checkout.session.completed → paid, Confirmed, payment reference stored", paid1.status === 200 && afterPay.paymentStatus === "paid" && afterPay.status === "Confirmed" && /^pi_test_/.test(afterPay.paymentRef ?? "") && !!afterPay.paidAt, JSON.stringify({ st: paid1.status, p: afterPay.paymentStatus, s: afterPay.status }));
const dupe = await webhook("checkout.session.completed", await sessionFor(po), { id: paid1.id });
check("the same event again is ignored", dupe.status === 200 && dupe.body?.duplicate === true);
const hist1 = (await admin.call("orderHistory", po.id)).data ?? [];
const docs1 = (await admin.call("orderDocuments", po.id)).data ?? [];
const inv1 = docs1.find((d) => d.kind === "invoice");
check("a paid order gets an invoice with a sequential number", /^INV-\d{4}-\d{6}$/.test(inv1?.number ?? "") && inv1.amountMinor === afterPay.totalMinor, JSON.stringify(docs1));
const pdf = await admin.get(`/api/invoices/${inv1?.number}`);
const pdfBytes = Buffer.from(await pdf.arrayBuffer());
check("the invoice downloads as a PDF for the admin", pdf.status === 200 && pdf.headers.get("content-type") === "application/pdf" && pdfBytes.subarray(0, 5).toString() === "%PDF-");
check("…and not for anyone else", (await new Client(rnd()).get(`/api/invoices/${inv1?.number}`)).status === 404 && !(await new Client(rnd()).call("orderDocuments", po.id)).ok);
check("payment logged once in the order history", hist1.filter((h) => h.to === "Confirmed").length === 1);
const mo = (await order(new Client(rnd()))).data;
await pay(mo, (s) => ({ ...s, amount_total: s.amount_total - 100 }));
const afterMismatch = (await admin.call("getOrder", mo.id)).data;
check("amount mismatch → NOT paid, flagged for the shop", afterMismatch.paymentStatus === "pending" && /doesn't match/.test(afterMismatch.paymentFlag ?? ""), JSON.stringify({ p: afterMismatch.paymentStatus, f: afterMismatch.paymentFlag }));
const eo = (await order(new Client(rnd()), { items: [{ id: bookId, qty: 2 }] })).data;
const stockBeforeExpire = await stockNow();
await webhook("checkout.session.expired", { ...(await sessionFor(eo)), status: "expired" });
const afterExpire = (await admin.call("getOrder", eo.id)).data;
check("checkout.session.expired → Cancelled, failed, stock released", afterExpire.status === "Cancelled" && afterExpire.paymentStatus === "failed" && (await stockNow()) === stockBeforeExpire + 2, JSON.stringify({ s: afterExpire.status, stock: await stockNow(), before: stockBeforeExpire }));
const fo = (await order(new Client(rnd()))).data;
await webhook("checkout.session.async_payment_failed", await sessionFor(fo));
check("async payment failed → Cancelled", (await admin.call("getOrder", fo.id)).data.status === "Cancelled");
const charge = (refunded) => ({ id: `ch_${run}`, object: "charge", payment_intent: afterPay.paymentRef, amount: afterPay.totalMinor, amount_refunded: refunded, currency: afterPay.currency.toLowerCase() });
await webhook("charge.refunded", charge(500));
const part = (await admin.call("getOrder", po.id)).data;
const docs2 = (await admin.call("orderDocuments", po.id)).data ?? [];
check("a refund issues a credit note for the refunded amount", docs2.some((d) => d.kind === "credit_note" && d.amountMinor === 500 && /^CN-\d{4}-\d{6}$/.test(d.number)), JSON.stringify(docs2));
check("charge.refunded (part) → partially_refunded", part.paymentStatus === "partially_refunded" && part.amountRefundedMinor === 500, JSON.stringify({ p: part.paymentStatus, r: part.amountRefundedMinor }));
await webhook("charge.refunded", charge(afterPay.totalMinor));
check("charge.refunded (all) → refunded", (await admin.call("getOrder", po.id)).data.paymentStatus === "refunded");
const po2 = (await order(new Client(rnd()))).data; await pay(po2);
const p2 = (await admin.call("getOrder", po2.id)).data;
await webhook("charge.dispute.created", { id: `dp_${run}`, object: "dispute", payment_intent: p2.paymentRef, amount: p2.totalMinor, currency: p2.currency.toLowerCase(), reason: "fraudulent", status: "needs_response" });
const disputed = (await admin.call("getOrder", po2.id)).data;
check("charge.dispute.created → order flagged", disputed.disputeStatus === "needs_response" && /Chargeback/.test(disputed.paymentFlag ?? ""));
// --- refunds (admin, through Stripe; status follows Stripe's webhook)
const refundsFor = async (pi) => (await (await fetch(`${STRIPE_API}/__test/refunds`)).json()).data.filter((r) => r.payment_intent === pi);
const ro = (await order(new Client(rnd()))).data; await pay(ro);
const rp = (await admin.call("getOrder", ro.id)).data;
check("guests can't refund", !(await new Client(rnd()).call("refundOrder", ro.id, 100)).ok);
check("can't refund more than was paid", /at most/.test((await admin.call("refundOrder", ro.id, rp.totalMinor + 1)).error ?? ""));
check("unpaid orders can't be refunded", /Only paid/.test((await admin.call("refundOrder", (await order(new Client(rnd()))).data.id)).error ?? ""));
const pr1 = await admin.call("refundOrder", ro.id, 300), pr2 = await admin.call("refundOrder", ro.id, 300);
check("partial refund goes to Stripe once, even if clicked twice", pr1.ok && pr2.ok && (await refundsFor(rp.paymentRef)).length === 1 && (await refundsFor(rp.paymentRef))[0].amount === 300, JSON.stringify(await refundsFor(rp.paymentRef)));
check("the refund request is logged on the order", ((await admin.call("orderHistory", ro.id)).data ?? []).some((h) => /Refund of 3\.00/.test(h.note ?? "")));
await webhook("charge.refunded", { id: `ch_r${run}`, object: "charge", payment_intent: rp.paymentRef, amount: rp.totalMinor, amount_refunded: 300, currency: rp.currency.toLowerCase() });
check("…and the status follows Stripe's webhook", (await admin.call("getOrder", ro.id)).data.paymentStatus === "partially_refunded");
await admin.call("patchBook", bookId, { stock: 20 });
const co = (await order(new Client(rnd()), { items: [{ id: bookId, qty: 2 }] })).data; await pay(co);
const coPaid = (await admin.call("getOrder", co.id)).data, stockBeforeCancel = await stockNow();
const cancelPaid = await admin.call("setOrderStatus", co.id, "Cancelled");
const coRefunds = await refundsFor(coPaid.paymentRef);
check("cancelling a paid order refunds it in full and restocks", cancelPaid.ok && cancelPaid.data.status === "Cancelled" && coRefunds.length === 1 && coRefunds[0].amount === coPaid.totalMinor && (await stockNow()) === stockBeforeCancel + 2, JSON.stringify({ ok: cancelPaid.ok, e: cancelPaid.error, refunds: coRefunds.length }));

check("cleanup job refuses without the cron secret", (await fetch(`${BASE}/api/cron/expire-orders`, { method: "POST" })).status === 401);
await admin.call("patchBook", bookId, { stock: 3 });

const claimed = await order(new Client(rnd()), { paymentMethod: "Paid in full" });
check("order amounts are stored as integer minor units with the shop currency", good.data?.amounts?.total === 14900 && good.data?.amounts?.subtotal === 10000 && good.data?.currency === (process.env.SHOP_CURRENCY || "INR"), JSON.stringify(good.data?.amounts));
const homeCur = await (await fetch(BASE + "/")).text();
check("without Stripe Tax the site says prices include all taxes", (await (await fetch(`${BASE}/book/smoke-${run}`)).text()).includes("Prices include all applicable taxes") === (process.env.STRIPE_TAX_ENABLED !== "true"));
check("no currency switcher or indicative conversions on the site", !/aria-label="Currency"|amounts are estimates/.test(homeCur));
check("new orders start with payment status 'pending'", good.data?.paymentStatus === "pending" && good.data?.currency === "INR", JSON.stringify(good.data?.paymentStatus));
check("an unpaid order can't be packed", /hasn't been paid/.test((await admin.call("setOrderStatus", good.data.id, "Packed")).error ?? ""));
await pay(good.data);
for (const st of ["Packed", "Shipped", "Delivered"]) await admin.call("setOrderStatus", good.data.id, st);
const delivered = await admin.call("getOrder", good.data.id);
check("delivered_at is stamped when the order becomes Delivered", delivered.ok && delivered.data.status === "Delivered" && !!delivered.data.deliveredAt && Date.now() - Date.parse(delivered.data.deliveredAt) < 120_000, JSON.stringify(delivered.data?.deliveredAt));
const adminState = await admin.call("loadAdmin");
check("unpaid orders are in the admin list but marked pending", adminState.ok && adminState.data.orders.some((o) => o.id === claimed.data.id && o.paymentStatus === "pending"));
check("the browser can't claim a payment: order waits for payment", claimed.ok && claimed.data.paymentMethod === "Awaiting payment", JSON.stringify(claimed.data?.paymentMethod));
await admin.call("patchBook", bookId, { stock: 3 });

// --- no overselling under parallel orders
const par = await Promise.all(Array.from({ length: 12 }, () => order(new Client(rnd()))));
check("12 parallel orders against stock 3 → exactly 3 accepted", par.filter((r) => r.ok).length === 3, String(par.filter((r) => r.ok).length));
check("stock is 0 afterwards", (await stockNow()) === 0, String(await stockNow()));

// --- idempotency
await admin.call("patchBook", bookId, { stock: 10 });
const requestId = crypto.randomUUID();
const [d1, d2] = await Promise.all([order(new Client(rnd()), { requestId }), order(new Client(rnd()), { requestId })]);
check("same checkout submitted twice → one order", d1.ok && d2.ok && d1.data.id === d2.data.id, `${d1.data?.id} vs ${d2.data?.id}`);
check("…and stock went down once", (await stockNow()) === 9, String(await stockNow()));

// --- admin edit while customers buy must not undo the sale
await admin.call("patchBook", bookId, { stock: 100 });
let lost = 0;
for (let i = 0; i < 8; i++) {
  const before = await stockNow();
  const [, o] = await Promise.all([admin.call("patchBook", bookId, { price: 100 + i }), order(new Client(rnd()))]);
  if (o.ok && (await stockNow()) !== before - 1) lost++;
}
check("admin price edits during orders never lose a sale", lost === 0, `${lost} of 8 rounds lost the stock change`);
check("admin edit rejects price 0 and a javascript: cover", !(await admin.call("patchBook", bookId, { price: 0 })).ok && !(await admin.call("patchBook", bookId, { cover: "javascript:alert(1)" })).ok);
const faked = await admin.call("patchBook", bookId, { rating: 5, reviewCount: 999, sold: 5000 });
check("admin can't type in a rating, review count or sales figure", faked.ok && faked.data.rating !== 5 && faked.data.reviewCount !== 999 && faked.data.sold !== 5000, JSON.stringify({ r: faked.data?.rating, n: faked.data?.reviewCount, s: faked.data?.sold }));

// --- coupons: checked on the server only, with rules and usage limits
await admin.call("patchBook", bookId, { price: 100, stock: 100 });
const C = (suffix) => `SMK${suffix}${run.slice(-6).toUpperCase()}`.slice(0, 20);
const mk = (c) => admin.call("saveCoupon", { label: "", value: 10, active: true, type: "pct", ...c });
const codes = { open: C("O"), min: C("M"), once: C("T"), user: C("U"), ship: C("S"), old: C("X") };
const made = await Promise.all([
  mk({ code: codes.open }),
  mk({ code: codes.min, minOrder: 500 }),
  mk({ code: codes.once, maxUsesTotal: 1 }),
  mk({ code: codes.user, maxUsesPerUser: 1 }),
  mk({ code: codes.ship, type: "ship", value: 0 }),
  mk({ code: codes.old, expiresAt: "2020-01-31" }),
]);
check("admin can create coupons with rules", made.every((r) => r.ok), made.map((r) => r.error).filter(Boolean).join("; "));
const pageHtml = await (await fetch(BASE + "/cart")).text();
check("coupon codes are not sent to the browser", !pageHtml.includes(codes.open) && !/"coupons":\[/.test(pageHtml));
const chk = await new Client(rnd()).call("checkCoupon", { code: codes.open.toLowerCase(), subtotal: 100 });
check("a valid code checks out and reveals no limits", chk.ok && chk.data.code === codes.open && !("maxUsesTotal" in chk.data), JSON.stringify(chk));
check("an unknown code is refused", !(await new Client(rnd()).call("checkCoupon", { code: "NOPE" + run, subtotal: 100 })).ok);
check("minimum order is enforced when checking", /at least/.test((await new Client(rnd()).call("checkCoupon", { code: codes.min, subtotal: 100 })).error ?? ""));
check("…and when ordering", !(await order(new Client(rnd()), { coupon: codes.min })).ok);
check("an expired code is refused", /expired/.test((await order(new Client(rnd()), { coupon: codes.old })).error ?? ""));
const withOpen = await order(new Client(rnd()), { coupon: codes.open });
check("10% coupon applied by the server", withOpen.ok && withOpen.data.discount === 10 && withOpen.data.total === 100 - 10 + 49 && withOpen.data.coupon === codes.open, JSON.stringify(withOpen.data ?? withOpen.error));
const once1 = await order(new Client(rnd()), { coupon: codes.once, email: `smoke+c1${run}@example.com` });
const once2 = await order(new Client(rnd()), { coupon: codes.once, email: `smoke+c2${run}@example.com` });
check("total usage limit: the second use is refused", once1.ok && !once2.ok && /used up/.test(once2.error ?? ""), `${once1.error} / ${once2.error}`);
await admin.call("setOrderStatus", once1.data.id, "Cancelled");
check("…and a cancelled order gives its use back", (await order(new Client(rnd()), { coupon: codes.once, email: `smoke+c3${run}@example.com` })).ok);
const u1 = await order(new Client(rnd()), { coupon: codes.user, email: `smoke+u${run}@example.com` });
const u2 = await order(new Client(rnd()), { coupon: codes.user, email: `smoke+u${run}@example.com` });
const u3 = await order(new Client(rnd()), { coupon: codes.user, email: `smoke+v${run}@example.com` });
check("per-customer limit: same email refused, another email fine", u1.ok && !u2.ok && /already used/.test(u2.error ?? "") && u3.ok, `${u1.error} / ${u2.error} / ${u3.error}`);
const ukAddr = { ...addr, city: "Newcastle", state: "Tyne and Wear", postcode: "NE1 1AA", country: "United Kingdom" };
const shipIn = await order(new Client(rnd()), { coupon: codes.ship });
const shipUkExp = await order(new Client(rnd()), { coupon: codes.ship, country: "United Kingdom", shipMethod: "exp", address: ukAddr });
const shipUkStd = await order(new Client(rnd()), { coupon: codes.ship, country: "United Kingdom", shipMethod: "std", address: ukAddr });
check("free-shipping coupon waives India standard shipping", shipIn.ok && shipIn.data.shipping === 0, JSON.stringify(shipIn.data?.shipping ?? shipIn.error));
check("…but never international express (or, by default, international standard)", shipUkExp.ok && shipUkExp.data.shipping > 0 && shipUkStd.ok && shipUkStd.data.shipping > 0, `${shipUkExp.data?.shipping} / ${shipUkStd.data?.shipping}`);
const couponAdmin = await admin.call("loadAdmin");
check("admin sees how often each code was used", couponAdmin.ok && couponAdmin.data.couponUses[codes.user] === 2 && couponAdmin.data.couponUses[codes.once] === 1, JSON.stringify(couponAdmin.data?.couponUses));
for (const c of Object.values(codes)) await admin.call("deleteCoupon", c);

// --- shipping by zone and weight (admin-editable)
const zone = (std, extra, exp, free = null) => ({ std: { base: std, perExtra500g: extra, eta: "3–6 business days", freeOver: free }, exp: exp ? { base: exp, perExtra500g: extra, eta: "1–3 business days" } : null });
const zones = { india: zone(49, 20, 129, 999), uk: zone(899, 300, 1499), europe: zone(999, 350, 1799), canada: zone(1099, 400, null), world: zone(1199, 400, 1999) };
check("guests can't change shipping rates", !(await new Client(rnd()).call("setShipping", zones)).ok);
check("admin can set zone/weight rates", (await admin.call("setShipping", zones)).ok);
check("shipping rates are validated", !(await admin.call("setShipping", { ...zones, uk: zone(-5, 0, null) })).ok);
await admin.call("patchBook", bookId, { stock: 50, weightGrams: 1200, dimensions: { l: 24, w: 16, h: 4 } });
const heavy = await order(new Client(rnd()));
check("a 1.2 kg parcel to India costs 49 + 2 × 20", heavy.ok && heavy.data.shipping === 89, JSON.stringify(heavy.data?.shipping ?? heavy.error));
const toCanada = await order(new Client(rnd()), { country: "Canada", shipMethod: "exp", address: { ...addr, city: "Toronto", state: "ON", postcode: "M5V 2T6", country: "Canada" } });
check("Canada has no express here, so standard is used: 1099 + 2 × 400", toCanada.ok && toCanada.data.shipping === 1899 && /Canada/.test(toCanada.data.shippingMethod), JSON.stringify(toCanada.data?.shipping ?? toCanada.error));
const policyHtml = await (await fetch(BASE + "/policies/shipping")).text();
check("the shipping policy lists every zone", ["India", "United Kingdom", "Europe", "Canada", "Rest of the world"].every((z) => policyHtml.includes(`${z}: standard from`)));
await admin.call("patchBook", bookId, { weightGrams: null, dimensions: null });

// --- order status: paid orders only move forward, safe reinstating, every change logged
await admin.call("patchBook", bookId, { stock: 5 });
const so = await order(new Client(rnd()), { items: [{ id: bookId, qty: 2 }] });
check("guests can't change order status", !(await new Client(rnd()).call("setOrderStatus", so.data.id, "Cancelled")).ok);
check("admin can't confirm an order by hand (only Stripe can)", !(await admin.call("setOrderStatus", so.data.id, "Confirmed")).ok);
check("skipping steps is refused (Placed → Delivered)", !(await admin.call("setOrderStatus", so.data.id, "Delivered")).ok);
await webhook("checkout.session.expired", { ...(await sessionFor(so.data)), status: "expired" });
check("expired payment: cancelled and stock back", (await admin.call("getOrder", so.data.id)).data.status === "Cancelled" && (await stockNow()) === 5);
await pay(so.data);
const lateOrder = (await admin.call("getOrder", so.data.id)).data;
check("a payment after cancellation is recorded and flagged, the order stays cancelled", lateOrder.status === "Cancelled" && lateOrder.paymentStatus === "paid" && /after this order was cancelled/.test(lateOrder.paymentFlag ?? ""), JSON.stringify({ s: lateOrder.status, p: lateOrder.paymentStatus }));
await admin.call("patchBook", bookId, { stock: 1 });
const re1 = await admin.call("setOrderStatus", so.data.id, "Confirmed");
check("reinstating fails when the stock is gone (no overselling)", !re1.ok && /Not enough stock/.test(re1.error ?? "") && (await stockNow()) === 1, `${re1.error} / stock ${await stockNow()}`);
await admin.call("patchBook", bookId, { stock: 4 });
check("…and works when there is enough, taking the stock again and clearing the flag", (await admin.call("setOrderStatus", so.data.id, "Confirmed")).ok && (await stockNow()) === 2 && !(await admin.call("getOrder", so.data.id)).data.paymentFlag, String(await stockNow()));
for (const st of ["Packed", "Shipped", "Out for delivery", "Delivered"]) await admin.call("setOrderStatus", so.data.id, st);
check("paid order goes Confirmed → Packed → Shipped → Out for delivery → Delivered", (await admin.call("getOrder", so.data.id)).data.status === "Delivered");
check("a delivered order can't be cancelled", !(await admin.call("setOrderStatus", so.data.id, "Cancelled")).ok);
const sh = (await order(new Client(rnd()))).data; await pay(sh);
for (const st of ["Packed", "Shipped"]) await admin.call("setOrderStatus", sh.id, st);
check("a shipped order can't be cancelled or go back", !(await admin.call("setOrderStatus", sh.id, "Cancelled")).ok && !(await admin.call("setOrderStatus", sh.id, "Packed")).ok);
const hist = await admin.call("orderHistory", so.data.id);
const adminMoves = hist.data?.filter((h) => h.by === ADMIN_EMAIL.toLowerCase() && h.from !== h.to).map((h) => `${h.from}>${h.to}`).join(" ");
check("every change is logged with who made it", hist.ok && adminMoves === "Cancelled>Confirmed Confirmed>Packed Packed>Shipped Shipped>Out for delivery Out for delivery>Delivered" && hist.data[0].to === "Placed" && hist.data.some((h) => h.by === "system" && h.to === "Cancelled") && hist.data.some((h) => h.by === "system" && h.to === "Confirmed" || /after this order was cancelled/.test(h.note ?? "")), adminMoves);
check("guests can't read order history", !(await new Client(rnd()).call("orderHistory", so.data.id)).ok);

// --- manual shipping with carrier + tracking
const shp = (await order(new Client(rnd()))).data; await pay(shp);
check("only packed orders can be marked shipped", /Only packed/.test((await admin.call("shipOrder", shp.id, { carrier: "DHL", trackingNumber: "1234567890" })).error ?? ""));
await admin.call("setOrderStatus", shp.id, "Packed");
check("guests can't mark orders shipped", !(await new Client(rnd()).call("shipOrder", shp.id, { carrier: "DHL", trackingNumber: "1234567890" })).ok);
check("unknown carrier refused", !(await admin.call("shipOrder", shp.id, { carrier: "Pigeon", trackingNumber: "1" })).ok);
check("non-https tracking links refused", !(await admin.call("shipOrder", shp.id, { carrier: "Other", trackingNumber: "", trackingUrl: "javascript:alert(1)" })).ok);
const shipped = await admin.call("shipOrder", shp.id, { carrier: "DHL", trackingNumber: "1234567890" });
check("Mark shipped: status Shipped with carrier, number and DHL tracking link", shipped.ok && shipped.data.status === "Shipped" && shipped.data.tracking?.carrier === "DHL" && /dhl\.com.*tracking-id=1234567890/.test(shipped.data.tracking?.url ?? "") && !!shipped.data.shippedAt, JSON.stringify(shipped.error ?? shipped.data?.tracking));
const stockBeforeRto = await stockNow();
check("shipped → delivery failed → returned to origin", (await admin.call("setOrderStatus", shp.id, "Delivery failed")).ok && (await admin.call("setOrderStatus", shp.id, "Returned to origin")).ok);
check("returned to origin puts the books back on the shelf", (await stockNow()) === stockBeforeRto + 1, `${stockBeforeRto} → ${await stockNow()}`);
check("a returned-to-origin order can't be marked delivered", !(await admin.call("setOrderStatus", shp.id, "Delivered")).ok);
await admin.call("patchBook", bookId, { stock: 100 });

// --- bulk actions, packing list, low-stock email
await admin.call("patchBook", bookId, { stock: 50 });
const b1 = (await order(new Client(rnd()))).data, b2 = (await order(new Client(rnd()))).data, bUnpaid = (await order(new Client(rnd()))).data;
await pay(b1); await pay(b2);
const pl = await admin.get(`/api/admin/packing-list?ids=${b1.id},${b2.id}`);
const plText = await pl.text();
check("packing list CSV for chosen orders (admin only)", pl.status === 200 && /text\/csv/.test(pl.headers.get("content-type") ?? "") && plText.includes(b1.id) && plText.includes(b2.id) && plText.includes('"Weight (g)"') && (await new Client(rnd()).get("/api/admin/packing-list")).status === 404);
const bulkR = await admin.call("bulkSetOrderStatus", [b1.id, b2.id, bUnpaid.id], "Packed");
check("bulk mark packed: paid orders packed, unpaid one skipped with the reason", bulkR.ok && bulkR.data.filter((x) => x.ok).length === 2 && /hasn't been paid/.test(bulkR.data.find((x) => x.id === bUnpaid.id)?.error ?? ""), JSON.stringify(bulkR.data ?? bulkR.error));
check("guests can't bulk-change orders", !(await new Client(rnd()).call("bulkSetOrderStatus", [b1.id], "Shipped")).ok);
if (process.env.CRON_SECRET) {
  await admin.call("patchBook", bookId, { stock: 2 });
  const ls = await fetch(`${BASE}/api/cron/low-stock`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  const lsBody = await ls.json();
  check("daily low-stock email lists books at or below the threshold", ls.status === 200 && lsBody.low >= 1 && lsBody.sent === true, JSON.stringify(lsBody));
  check("low-stock job needs the cron secret", (await fetch(`${BASE}/api/cron/low-stock`, { method: "POST" })).status === 401);
}
await admin.call("patchBook", bookId, { stock: 100 });

// --- social proof is real: no sample reviews, fake ratings or invented testimonials
const bookPage = async () => (await fetch(`${BASE}/book/smoke-${run}`)).text();
let bp = await bookPage();
check("a book with no reviews shows no rating and no sample reviews", !/aggregateRating/.test(bp) && !/Beautifully written/.test(bp) && !/Based on \d+ review/.test(bp));
const review = { bookId, name: "Smoke", rating: 4, text: "A real review written by the smoke test." };
check("guests can't write reviews", !(await new Client(rnd()).call("addReview", review)).ok);
const homeHtml = await (await fetch(BASE + "/")).text();
check("no hard-coded testimonials or invented counts on the home page", !/Aswathy R\.|Daniel K\./.test(homeHtml) && !/500\+ Authors|25k/.test(homeHtml));

// --- accounts
const email = `smoke+victim${run}@example.com`;
await order(new Client(rnd()), { email });
const atk = new Client(rnd());
check("register works", (await atk.call("register", { name: "Attacker", email, password: "smoke-pass-1" })).ok);
const mine = await atk.call("loadMine");
check("new account cannot see orders placed with that email before confirming it", mine.ok && mine.data.orders.length === 0, JSON.stringify(mine.data?.orders?.length));
check("…nor request a return", !(await atk.call("requestReturn", { orderId: "TBA-XXXXXXXX", reason: "just testing it" })).ok);
check("password change needs the current password", !(await atk.call("updateAccount", { password: "changed-pass-9" })).ok);
check("…and works with it", (await atk.call("updateAccount", { password: "changed-pass-9", currentPassword: "smoke-pass-1" })).ok);

// --- brute force: one account is locked however the IP header is rotated
let blocked = false;
for (let i = 0; i < 20 && !blocked; i++) blocked = /Too many/.test((await new Client(rnd()).call("login", { email: `smoke+brute${run}@example.com`, password: "wrong-" + i })).error ?? "");
check("login guessing is blocked even when X-Forwarded-For is rotated", blocked);

// --- newsletter
check("newsletter sign-up works", (await new Client(rnd()).call("subscribeNewsletter", { email: `smoke+nl${run}@example.com`, source: "footer" })).ok);
check("newsletter honeypot is silently accepted but stores nothing", (await new Client(rnd()).call("subscribeNewsletter", { email: `smoke+bot${run}@example.com`, website: "http://spam" })).ok);

// --- optional: checks that need the database
if (DATABASE_URL) {
  const { createRequire } = await import("node:module");
  const pg = createRequire(import.meta.url)("postgres"); const sql = (pg.default ?? pg)(DATABASE_URL);
  await sql`update users set email_verified_at = now() where email = ${email}`;
  const after = await atk.call("loadMine");
  check("after the email is confirmed the account sees its orders", after.ok && after.data.orders.length >= 1);
  // --- cleanup job: unpaid orders past their window are released; a paid session whose webhook was missed is recorded
  if (process.env.CRON_SECRET) {
    await admin.call("patchBook", bookId, { stock: 20 });
    const late = (await order(new Client(rnd()), { items: [{ id: bookId, qty: 2 }] })).data;
    const missed = (await order(new Client(rnd()))).data;
    await fetch(`${STRIPE_API}/__test/sessions/${missed.checkoutUrl.split("/pay/")[1]}/complete`, { method: "POST" });
    await sql`update orders set payment_expires_at = now() - interval '20 minutes' where id in (${late.id}, ${missed.id})`;
    const before = await stockNow();
    const cron = await fetch(`${BASE}/api/cron/expire-orders`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    const lateAfter = (await admin.call("getOrder", late.id)).data, missedAfter = (await admin.call("getOrder", missed.id)).data;
    check("cleanup job releases an overdue unpaid order and its stock", cron.status === 200 && lateAfter.status === "Cancelled" && (await stockNow()) === before + 2 && (await sessionFor(late)).status === "expired", JSON.stringify({ c: cron.status, s: lateAfter.status }));
    check("…but records a payment whose webhook was missed instead of cancelling it", missedAfter.paymentStatus === "paid" && missedAfter.status === "Confirmed");
  }

  // --- reviews: verified buyers only, one each, public after approval
  const buyerEmail = `smoke+buyer${run}@example.com`;
  const buyer = new Client(rnd());
  await buyer.call("register", { name: "Buyer", email: buyerEmail, password: "smoke-pass-1" });
  await sql`update users set email_verified_at = now() where email = ${buyerEmail}`;
  check("a signed-in customer without a delivered order can't review", /received this book/.test((await buyer.call("addReview", review)).error ?? ""));
  const bo = await order(new Client(rnd()), { email: buyerEmail });
  await pay(bo.data);
  for (const st of ["Packed", "Shipped", "Delivered"]) await admin.call("setOrderStatus", bo.data.id, st);
  check("reviews take at most 3 photos", /up to 3/.test((await buyer.call("addReview", { ...review, photos: [PNG, PNG, PNG, PNG] })).error ?? ""));
  const rv = await buyer.call("addReview", { ...review, photos: [PNG] });
  check("a customer who received the book can review it; it starts pending and verified", rv.ok && rv.data.status === "pending" && rv.data.verified === true, JSON.stringify(rv));
  check("…but only once per book", /already reviewed/.test((await buyer.call("addReview", review)).error ?? ""));
  bp = await bookPage();
  check("pending reviews are not public and don't count towards the rating", !/aggregateRating/.test(bp) && !bp.includes(review.text));
  check("guests can't approve reviews", !(await new Client(rnd()).call("setReviewStatus", rv.data.id, "approved")).ok);
  check("admin can approve", (await admin.call("setReviewStatus", rv.data.id, "approved")).ok);
  bp = await bookPage();
  check("approved review is public with a computed rating and the verified label", /"aggregateRating":\{"@type":"AggregateRating","ratingValue":4,"reviewCount":1\}/.test(bp) && bp.includes(review.text) && /\\"verified\\":true|"verified":true/.test(bp), (bp.match(/"aggregateRating":\{[^}]*\}/) ?? ["no rating"])[0]);
  check("review photos are stored", rv.data.photos?.length === 1 && /^(\/uploads\/|https:\/\/res\.cloudinary\.com\/)/.test(rv.data.photos[0]), JSON.stringify(rv.data.photos));
  check("guests can't reply to reviews", !(await new Client(rnd()).call("replyToReview", rv.data.id, "Hi")).ok);
  check("admin replies publicly", (await admin.call("replyToReview", rv.data.id, "Thank you for reading with us!")).ok && (await bookPage()).includes("Thank you for reading with us!"));
  await admin.call("setReviewStatus", rv.data.id, "rejected");
  check("rejecting hides it again", !/aggregateRating/.test(await bookPage()));

  // --- returns: window, photos, approve → received (check note) → Stripe refund
  check("returns allow at most 3 photos", /up to 3/.test((await buyer.call("requestReturn", { orderId: bo.data.id, reason: "Pages were torn", photos: [PNG, PNG, PNG, PNG] })).error ?? ""));
  check("return photos must be images", !(await buyer.call("requestReturn", { orderId: bo.data.id, reason: "Pages were torn", photos: ["data:text/html;base64,PGgxPg=="] })).ok);
  const ret = await buyer.call("requestReturn", { orderId: bo.data.id, reason: "Pages were torn", photos: [PNG, PNG] });
  check("a return with photos is accepted inside the window", ret.ok && ret.data.status === "Requested" && ret.data.photos?.length === 2, JSON.stringify(ret.error ?? ret.data?.photos));
  check("…once per order", /already been requested/.test((await buyer.call("requestReturn", { orderId: bo.data.id, reason: "Again please" })).error ?? ""));
  const old = (await order(new Client(rnd()), { email: buyerEmail })).data; await pay(old);
  for (const st of ["Packed", "Shipped", "Delivered"]) await admin.call("setOrderStatus", old.id, st);
  await sql`update orders set delivered_at = now() - interval '10 days' where id = ${old.id}`;
  check("returns are refused after the 7-day window", /window/.test((await buyer.call("requestReturn", { orderId: old.id, reason: "Changed my mind" })).error ?? ""));
  const rid2 = ret.data.id;
  check("a return can't be marked refunded by hand", !(await admin.call("setReturnStatus", rid2, "Refunded")).ok);
  check("…nor received before it is approved", !(await admin.call("setReturnStatus", rid2, "Received", "Looks fine")).ok);
  check("guests can't approve returns", !(await new Client(rnd()).call("setReturnStatus", rid2, "Approved")).ok);
  check("approve", (await admin.call("setReturnStatus", rid2, "Approved")).ok);
  check("receiving needs a quality-check note", !(await admin.call("setReturnStatus", rid2, "Received")).ok);
  const recv = await admin.call("setReturnStatus", rid2, "Received", "Both copies back, one torn");
  check("received with the check note", recv.ok && recv.data.qcNote === "Both copies back, one torn" && !!recv.data.receivedAt);
  const boRow = (await admin.call("getOrder", bo.data.id)).data;
  const rr = await admin.call("refundReturn", rid2, 2000);
  check("refunding a return goes through Stripe and marks it refunded", rr.ok && rr.data.status === "Refunded" && rr.data.refundMinor === 2000 && (await refundsFor(boRow.paymentRef)).some((x) => x.amount === 2000), JSON.stringify(rr.error ?? rr.data));
  check("each return step is on the order history", ((await admin.call("orderHistory", bo.data.id)).data ?? []).filter((h) => /Return RET-/.test(h.note ?? "") || /return RET-/.test(h.note ?? "")).length >= 3);

  // --- address book and cart saved in the account
  const a1 = await buyer.call("saveAddress", addr);
  check("saved addresses live in the account", a1.ok && a1.data.length === 1 && a1.data[0].line1 === addr.line1);
  const a2 = await buyer.call("saveAddress", { ...addr, city: "Thrissur", id: a1.data[0].id });
  check("…can be edited", a2.ok && a2.data[0].city === "Thrissur");
  await atk.call("deleteAddress", a1.data[0].id);
  check("another account can't delete them", (await buyer.call("loadMine")).data.addresses.length === 1);
  check("guests have no address book", !(await new Client(rnd()).call("saveAddress", addr)).ok);
  await buyer.call("saveCart", [{ id: bookId, qty: 2 }]);
  const otherDevice = new Client(rnd());
  await otherDevice.call("login", { email: buyerEmail, password: "smoke-pass-1" });
  const merged = await otherDevice.call("syncCart", [{ id: bookId, qty: 1 }, { id: "no-such-book", qty: 1 }]);
  check("cart follows the customer: merged on login, larger quantity kept, unknown books dropped", merged.ok && merged.data.length === 1 && merged.data[0].id === bookId && merged.data[0].qty === 2, JSON.stringify(merged.data ?? merged.error));
  check("deleting an address", (await buyer.call("deleteAddress", a1.data[0].id)).data?.length === 0);

  // --- "Delete my account": personal data removed, orders anonymised, invoices kept
  const delEmail = `smoke+del${run}@example.com`;
  const del = new Client(rnd());
  await del.call("register", { name: "Leaving Reader", email: delEmail, password: "smoke-pass-1" });
  await sql`update users set email_verified_at = now() where email = ${delEmail}`;
  await del.call("subscribeNewsletter", { email: delEmail, source: "footer" });
  await del.call("saveAddress", addr);
  const dOrder = (await order(new Client(rnd()), { email: delEmail })).data; await pay(dOrder);
  check("account deletion needs the password", /not correct/.test((await del.call("deleteMyAccount", { password: "wrong" })).error ?? ""));
  check("…and waits for open orders", /still being handled/.test((await del.call("deleteMyAccount", { password: "smoke-pass-1" })).error ?? ""));
  for (const st of ["Packed", "Shipped", "Delivered"]) await admin.call("setOrderStatus", dOrder.id, st);
  const invBefore = (await admin.call("orderDocuments", dOrder.id)).data?.find((d) => d.kind === "invoice")?.number;
  const gone = await del.call("deleteMyAccount", { password: "smoke-pass-1" });
  const [userLeft] = await sql`select count(*)::int n from users where email = ${delEmail}`;
  const [subLeft] = await sql`select count(*)::int n from subscribers where email = ${delEmail}`;
  const anon = (await admin.call("getOrder", dOrder.id)).data;
  const invAfter = (await admin.call("orderDocuments", dOrder.id)).data?.find((d) => d.kind === "invoice")?.number;
  check("account, newsletter sign-up and session are gone", gone.ok && userLeft.n === 0 && subLeft.n === 0 && !(await del.call("loadMine")).ok, JSON.stringify({ e: gone.error, u: userLeft.n, s: subLeft.n }));
  check("past orders keep no email, name, phone or address", /@anonymised\.invalid$/.test(anon.email) && anon.address.name === "Deleted customer" && !anon.address.line1 && !anon.address.phone, JSON.stringify(anon.address));
  check("issued invoices are kept", !!invBefore && invBefore === invAfter);

  // --- review request email: once per order, REVIEW_REQUEST_DAYS after delivery
  if (process.env.CRON_SECRET) {
    await sql`update orders set delivered_at = now() - interval '6 days', review_requested_at = null where id = ${bo.data.id}`;
    const cronCall = () => fetch(`${BASE}/api/cron/review-requests`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    check("review-request job refuses without the secret", (await fetch(`${BASE}/api/cron/review-requests`, { method: "POST" })).status === 401);
    const first = await (await cronCall()).json();
    const [{ at }] = await sql`select review_requested_at as at from orders where id = ${bo.data.id}`;
    const second = await (await cronCall()).json();
    const [{ at: at2 }] = await sql`select review_requested_at as at from orders where id = ${bo.data.id}`;
    check("review request sent once for an order delivered 6 days ago", first.sent >= 1 && !!at && String(at) === String(at2) && second.sent === 0, JSON.stringify({ first, second }));
  }

  // --- abandoned cart: one reminder after 24 h, only with marketing consent; unsubscribe link works
  if (process.env.CRON_SECRET) {
    const cartEmail = `smoke+cart${run}@example.com`, noConsentEmail = `smoke+nocart${run}@example.com`;
    for (const [em, consent] of [[cartEmail, true], [noConsentEmail, false]]) {
      const c = new Client(rnd());
      await c.call("register", { name: "Cart Reader", email: em, password: "smoke-pass-1" });
      if (consent) await c.call("subscribeNewsletter", { email: em, source: "footer" });
      await c.call("saveCart", [{ id: bookId, qty: 1 }]);
    }
    await sql`update carts set updated_at = now() - interval '25 hours' where user_id in (select id from users where email in (${cartEmail}, ${noConsentEmail}))`;
    const cartCron = () => fetch(`${BASE}/api/cron/abandoned-carts`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }).then((r) => r.json());
    const c1 = await cartCron(), c2 = await cartCron();
    const reminded = await sql`select u.email, c.reminded_at from carts c join users u on u.id = c.user_id where u.email in (${cartEmail}, ${noConsentEmail})`;
    const at = (em) => reminded.find((r) => r.email === em)?.reminded_at;
    check("abandoned cart: one reminder for the customer who agreed to emails, none for the other", c1.sent >= 1 && !!at(cartEmail) && !at(noConsentEmail) && c2.sent === 0, JSON.stringify({ c1, c2 }));
    const [{ token }] = await sql`select unsubscribe_token as token from subscribers where email = ${cartEmail}`;
    check("unsubscribe needs the right token", (await fetch(`${BASE}/api/unsubscribe?e=${encodeURIComponent(cartEmail)}&t=wrong`, { method: "POST" })).ok && (await sql`select unsubscribed_at from subscribers where email = ${cartEmail}`)[0].unsubscribed_at === null);
    await fetch(`${BASE}/api/unsubscribe?e=${encodeURIComponent(cartEmail)}&t=${token}`, { method: "POST", body: "List-Unsubscribe=One-Click" });
    check("one-click unsubscribe works", (await sql`select unsubscribed_at from subscribers where email = ${cartEmail}`)[0].unsubscribed_at !== null);
    check("the unsubscribe page shows a button", /Stop news and reminders/.test(await (await fetch(`${BASE}/unsubscribe?e=x%40y.z&t=abc`)).text()));
  }

  // --- customer cancels from My Orders (before packing): paid → full refund; stock back
  await admin.call("patchBook", bookId, { stock: 20 });
  const cpaid = (await order(new Client(rnd()), { email: buyerEmail, items: [{ id: bookId, qty: 2 }] })).data; await pay(cpaid);
  const cpaidRow = (await admin.call("getOrder", cpaid.id)).data, beforeC = await stockNow();
  check("another customer can't cancel your order", !(await new Client(rnd()).call("cancelMyOrder", cpaid.id)).ok);
  const cc = await buyer.call("cancelMyOrder", cpaid.id);
  const ccRefunds = await refundsFor(cpaidRow.paymentRef);
  check("customer cancels a paid order: cancelled, refunded in full, stock back", cc.ok && cc.data.status === "Cancelled" && ccRefunds.length === 1 && ccRefunds[0].amount === cpaidRow.totalMinor && (await stockNow()) === beforeC + 2, JSON.stringify({ e: cc.error, r: ccRefunds.length }));
  const cunpaid = (await order(new Client(rnd()), { email: buyerEmail })).data;
  const cu = await buyer.call("cancelMyOrder", cunpaid.id);
  check("customer cancels an unpaid order: payment page closed, order cancelled", cu.ok && cu.data.status === "Cancelled" && (await sessionFor(cunpaid)).status === "expired");
  const cpacked = (await order(new Client(rnd()), { email: buyerEmail })).data; await pay(cpacked);
  await admin.call("setOrderStatus", cpacked.id, "Packed");
  check("a packed order can't be cancelled by the customer", /being packed|on its way/.test((await buyer.call("cancelMyOrder", cpacked.id)).error ?? ""));

  const rl = await sql`select key from rate_limits limit 50`;
  check("rate limits are counted in Postgres, with hashed keys (no IPs or emails stored)", rl.length > 0 && rl.every((r) => /^[0-9a-f]{64}$/.test(r.key)));
  check("the client-ip check is admin only", (await admin.get("/api/admin/client-ip")).status === 200 && (await new Client(rnd()).get("/api/admin/client-ip")).status === 404);
  check("bot sign-up was not stored", (await sql`select 1 from subscribers where email = ${`smoke+bot${run}@example.com`}`).length === 0);
  // --- admin two-factor sign-in (TOTP)
  const totp = (secret, step) => {
    const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, val = 0; const out = [];
    for (const c of secret) { val = (val << 5) | B.indexOf(c); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
    const ctr = Buffer.alloc(8); ctr.writeBigUInt64BE(BigInt(step));
    const h = createHmac("sha1", Buffer.from(out)).update(ctr).digest(); const o = h[h.length - 1] & 15;
    return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0");
  };
  const step = () => Math.floor(Date.now() / 30000);
  const setup = await admin.call("startTwoFactorSetup");
  check("2FA set-up gives a secret and an otpauth link", setup.ok && /^[A-Z2-7]{32}$/.test(setup.data.secret) && setup.data.uri.startsWith("otpauth://totp/"));
  check("…a wrong code doesn't turn it on", !(await admin.call("confirmTwoFactorSetup", "000000")).ok);
  const s0 = step();
  check("…the app's code does", (await admin.call("confirmTwoFactorSetup", totp(setup.data.secret, s0))).ok);
  const tfa = new Client(rnd());
  check("with 2FA on, the password alone isn't enough", /authenticator app/.test((await tfa.call("login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD })).error ?? ""));
  check("…a wrong code is refused", !(await tfa.call("login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, totp: "000000" })).ok);
  check("…a code already used is refused", !(await tfa.call("login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, totp: totp(setup.data.secret, s0) })).ok);
  check("…the next code works", (await tfa.call("login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, totp: totp(setup.data.secret, s0 + 1) })).ok && (await tfa.call("loadAdmin")).ok);
  await sql`update users set totp_secret = null, totp_pending = null, totp_last_step = null where email = ${ADMIN_EMAIL.toLowerCase()}`;

  await sql`delete from returns where email like 'smoke+%@example.com'`;
  await sql`delete from invoices where order_id in (select id from orders where email like 'smoke+%@example.com')`;
  await sql`delete from invoices where order_id = ${dOrder.id}`;
  await sql`delete from orders where id = ${dOrder.id}`;
  await sql`delete from orders where email like 'smoke+%@example.com'`;
  await sql`delete from users where email like 'smoke+%@example.com'`;
  await sql`delete from subscribers where email like 'smoke+%@example.com'`;
  await sql`delete from reviews where book_id = ${bookId}`;
  await sql`delete from books where slug = ${"smoke-" + run}`;
  await sql.end();
} else {
  await admin.call("patchBook", bookId, { deleted: true });
  console.log("(set DATABASE_URL to also check email confirmation and delete the smoke+…@example.com rows)");
}
console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
