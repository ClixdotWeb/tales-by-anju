/**
 * A tiny in-memory stand-in for the parts of the Stripe API the shop uses, for the smoke test and CI. It never talks
 * to Stripe. The app only uses it when STRIPE_API_BASE points here AND the secret key is a sk_test_ key.
 *
 *   node scripts/fake-stripe.mjs            (listens on FAKE_STRIPE_PORT, default 12111)
 *
 * Supports: coupons.create, checkout.sessions.create / retrieve / expire, refunds.create, plus test helpers:
 *   GET  /pay/:id                → a stand-in for Stripe's hosted payment page (for the browser e2e test): "Pay" marks
 *                                  the session paid, sends a signed checkout.session.completed webhook to
 *                                  FAKE_STRIPE_WEBHOOK_URL (signed with STRIPE_WEBHOOK_SECRET) and redirects to success_url;
 *                                  "Back" goes to cancel_url.
 *   GET  /__test/sessions/:id   → the stored session (to build webhook events from)
 *   POST /__test/reset
 * Honours Idempotency-Key like Stripe (same key → same response).
 */
import http from "node:http";
import crypto from "node:crypto";

const WEBHOOK_URL = process.env.FAKE_STRIPE_WEBHOOK_URL || "http://localhost:3000/api/stripe/webhook";
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "";
/** Sends an event to the shop's webhook the way Stripe signs it. */
async function sendWebhook(type, object) {
  const payload = JSON.stringify({ id: `evt_fake_${crypto.randomBytes(8).toString("hex")}`, object: "event", type, created: Math.floor(Date.now() / 1000), data: { object } });
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac("sha256", WEBHOOK_SECRET).update(`${t}.${payload}`).digest("hex");
  const r = await fetch(WEBHOOK_URL, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=${sig}` }, body: payload });
  return r.status;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const PORT = Number(process.env.FAKE_STRIPE_PORT) || 12111;
const id = (p) => `${p}_test_${crypto.randomBytes(9).toString("hex")}`;
let sessions = new Map(), coupons = new Map(), refunds = new Map(), idem = new Map();

/** Stripe's form encoding: a[b][0][c]=1 → { a: { b: [ { c: "1" } ] } } */
function parseForm(body) {
  const out = {};
  for (const [rawKey, value] of new URLSearchParams(body)) {
    const keys = rawKey.replace(/\]/g, "").split("[");
    let cur = out;
    keys.forEach((k, i) => {
      const last = i === keys.length - 1;
      const nextIsIndex = !last && /^\d+$/.test(keys[i + 1]);
      if (last) cur[k] = value;
      else cur = cur[k] ??= nextIsIndex ? [] : {};
    });
  }
  return out;
}
const num = (v) => (v === undefined ? undefined : Number(v));

function createSession(p) {
  const lines = (p.line_items ?? []).map((l) => num(l.price_data.unit_amount) * num(l.quantity ?? 1));
  const subtotal = lines.reduce((a, b) => a + b, 0);
  const shipping = num(p.shipping_options?.[0]?.shipping_rate_data?.fixed_amount?.amount) ?? 0;
  const discount = (p.discounts ?? []).reduce((s, d) => s + (coupons.get(d.coupon)?.amount_off ?? 0), 0);
  const total = Math.max(0, subtotal + shipping - discount);
  const s = {
    id: id("cs"), object: "checkout.session", mode: p.mode, status: "open", payment_status: "unpaid",
    amount_subtotal: subtotal, amount_total: total, currency: p.line_items?.[0]?.price_data?.currency ?? "inr",
    total_details: { amount_discount: discount, amount_shipping: shipping, amount_tax: 0 },
    client_reference_id: p.client_reference_id ?? null, customer_email: p.customer_email ?? null,
    customer_details: { email: p.customer_email ?? null },
    metadata: p.metadata ?? {}, expires_at: num(p.expires_at) ?? Math.floor(Date.now() / 1000) + 86400,
    adaptive_pricing: p.adaptive_pricing ? { enabled: p.adaptive_pricing.enabled === "true" } : null,
    automatic_tax: { enabled: p.automatic_tax?.enabled === "true", status: null },
    payment_intent: id("pi"), success_url: p.success_url, cancel_url: p.cancel_url,
  };
  s.url = `http://localhost:${PORT}/pay/${s.id}`;
  sessions.set(s.id, s);
  return s;
}

const routes = [
  ["POST", /^\/v1\/coupons$/, (p) => { const c = { id: id("co"), object: "coupon", amount_off: num(p.amount_off), currency: p.currency, duration: p.duration, max_redemptions: num(p.max_redemptions) }; coupons.set(c.id, c); return c; }],
  ["POST", /^\/v1\/checkout\/sessions$/, (p) => createSession(p)],
  ["GET", /^\/v1\/checkout\/sessions\/([^/]+)$/, (_p, m) => sessions.get(m[1]) ?? [404, { error: { type: "invalid_request_error", message: "No such checkout.session" } }]],
  ["POST", /^\/v1\/checkout\/sessions\/([^/]+)\/expire$/, (_p, m) => {
    const s = sessions.get(m[1]);
    if (!s) return [404, { error: { type: "invalid_request_error", message: "No such checkout.session" } }];
    if (s.status !== "open") return [400, { error: { type: "invalid_request_error", message: `Session is ${s.status}` } }];
    s.status = "expired";
    return s;
  }],
  ["POST", /^\/v1\/refunds$/, (p) => {
    const r = { id: id("re"), object: "refund", amount: num(p.amount) ?? null, payment_intent: p.payment_intent ?? null, status: "succeeded", metadata: p.metadata ?? {}, currency: "inr" };
    refunds.set(r.id, r);
    return r;
  }],
  ["GET", /^\/__test\/sessions\/([^/]+)$/, (_p, m) => sessions.get(m[1]) ?? [404, { error: "none" }]],
  ["GET", /^\/__test\/refunds$/, () => ({ data: [...refunds.values()] })],
  ["POST", /^\/__test\/sessions\/([^/]+)\/complete$/, (_p, m) => { const s = sessions.get(m[1]); if (s) { s.status = "complete"; s.payment_status = "paid"; } return s ?? [404, {}]; }],
  ["POST", /^\/__test\/reset$/, () => { sessions = new Map(); coupons = new Map(); refunds = new Map(); idem = new Map(); return { ok: true }; }],
];

http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const url = new URL(req.url, "http://x");
    // Fake hosted payment page (browser e2e).
    const pay = /^\/pay\/([^/]+)(\/confirm|\/back)?$/.exec(url.pathname);
    if (pay) {
      const s = sessions.get(pay[1]);
      if (!s) { res.writeHead(404); return res.end("No such session"); }
      if (pay[2] === "/confirm" && req.method === "POST") {
        s.status = "complete"; s.payment_status = "paid";
        return void sendWebhook("checkout.session.completed", s).then((st) => {
          res.writeHead(303, { location: s.success_url.replace("{CHECKOUT_SESSION_ID}", s.id), "x-webhook-status": String(st) });
          res.end();
        });
      }
      if (pay[2] === "/back") { res.writeHead(303, { location: s.cancel_url }); return res.end(); }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(`<!doctype html><title>Fake Stripe Checkout</title><h1>Fake Stripe Checkout</h1>
        <p>Pay <strong data-amount="${s.amount_total}">${esc((s.amount_total / 100).toFixed(2))} ${esc(s.currency.toUpperCase())}</strong> for ${esc(s.client_reference_id)}</p>
        <form method="post" action="/pay/${esc(s.id)}/confirm"><button>Pay</button></form>
        <a href="/pay/${esc(s.id)}/back">Back</a>`);
    }
    const key = req.headers["idempotency-key"];
    const send = (status, obj) => { res.writeHead(status, { "content-type": "application/json", "request-id": id("req") }); res.end(JSON.stringify(obj)); };
    if (key && idem.has(key)) return send(...idem.get(key));
    for (const [method, re, fn] of routes) {
      const m = re.exec(url.pathname);
      if (m && method === req.method) {
        const out = fn(parseForm(body), m);
        const [status, obj] = Array.isArray(out) ? out : [200, out];
        if (key && req.method === "POST") idem.set(key, [status, obj]);
        return send(status, obj);
      }
    }
    send(404, { error: { type: "invalid_request_error", message: `fake-stripe: no route ${req.method} ${url.pathname}` } });
  });
}).listen(PORT, () => console.log(`fake Stripe on http://localhost:${PORT}`));
