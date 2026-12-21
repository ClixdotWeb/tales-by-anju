import { test } from "node:test";
import assert from "node:assert/strict";
import { cronAuthorized } from "./cron.ts";

const req = (auth?: string) => new Request("http://x/api/cron/x", { method: "POST", headers: auth ? { authorization: auth } : {} });
test("cron endpoints need the exact secret", () => {
  const secret = "a-long-cron-secret-123";
  assert.equal(cronAuthorized(req(`Bearer ${secret}`), secret), true);
  assert.equal(cronAuthorized(req(`Bearer ${secret}x`), secret), false);
  assert.equal(cronAuthorized(req(), secret), false);
  assert.equal(cronAuthorized(req(`Bearer ${secret}`), undefined), false, "no secret configured: refuse");
  assert.equal(cronAuthorized(req("Bearer short"), "short"), false, "too-short secrets are refused");
});
