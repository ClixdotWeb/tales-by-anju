/**
 * A tiny in-memory stand-in for the parts of the Stripe API the shop uses, for the smoke test and CI. It never talks
 * to Stripe. The app only uses it when STRIPE_API_BASE points here AND the secret key is a sk_test_ key.
 *
 *   node scripts/fake-stripe.mjs            (listens on FAKE_STRIPE_PORT, default 12111)
 *
 * Supports: coupons.create, checkout.sessions.create / retrieve / expire, refunds.create, plus test helpers:
 *   GET  /__test/sessions/:id   → the stored session (to build webhook events from)
 *   POST /__test/reset
 * Honours Idempotency-Key like Stripe (same key → same response).
 */
import http from "node:http";
import crypto from "node:crypto";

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
