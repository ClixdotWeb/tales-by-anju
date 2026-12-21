import { test } from "node:test";
import assert from "node:assert/strict";
import { newNonce, pageCsp } from "./csp.ts";

const script = (csp: string) => csp.split("; ").find((d) => d.startsWith("script-src "))!;

test("page CSP: scripts need the nonce, no unsafe-inline or eval in production", () => {
  const csp = pageCsp("abc123", { NODE_ENV: "production" });
  assert.match(script(csp), /'nonce-abc123'/);
  assert.match(script(csp), /'strict-dynamic'/);
  assert.doesNotMatch(script(csp), /unsafe-inline|unsafe-eval/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'self'/);
  assert.match(csp, /upgrade-insecure-requests/);
  assert.doesNotMatch(csp, /googletagmanager|facebook|challenges\.cloudflare/);
});
test("third-party hosts only when their ids are set", () => {
  const csp = pageCsp("n", { NODE_ENV: "production", NEXT_PUBLIC_GA_ID: "G-1", NEXT_PUBLIC_META_PIXEL_ID: "1", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "x" });
  assert.match(script(csp), /googletagmanager/);
  assert.match(script(csp), /connect\.facebook\.net/);
  assert.match(csp, /frame-src [^;]*challenges\.cloudflare\.com/);
});
test("nonces are random", () => {
  const a = newNonce(), b = newNonce();
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9+/]{22}==$/);
});
