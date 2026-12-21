import { test } from "node:test";
import assert from "node:assert/strict";
import { captchaEnabled, verifyCaptcha } from "./captcha.ts";

const env = { TURNSTILE_SECRET_KEY: "secret", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site" };
const answer = (json: unknown) => (async () => new Response(JSON.stringify(json))) as unknown as typeof fetch;

test("Turnstile is off unless both keys are set (then everything passes)", async () => {
  assert.equal(captchaEnabled({}), false);
  assert.equal(captchaEnabled({ TURNSTILE_SECRET_KEY: "x" }), false);
  assert.equal(captchaEnabled(env), true);
  assert.equal(await verifyCaptcha(undefined, null, { env: {} }), true);
});
test("with Turnstile on: a missing token fails, Cloudflare's answer decides", async () => {
  assert.equal(await verifyCaptcha("", null, { env, fetchFn: answer({ success: true }) }), false);
  assert.equal(await verifyCaptcha("tok", null, { env, fetchFn: answer({ success: true }) }), true);
  assert.equal(await verifyCaptcha("tok", null, { env, fetchFn: answer({ success: false }) }), false);
  assert.equal(await verifyCaptcha("tok", null, { env, fetchFn: answer({ success: true, action: "login" }), expectedAction: "register" }), false, "token made for another form");
  const down = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
  assert.equal(await verifyCaptcha("tok", null, { env, fetchFn: down }), false, "network trouble fails closed");
});
