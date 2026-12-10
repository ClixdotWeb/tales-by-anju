import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp } from "./ip.ts";

test("with one proxy the visitor is the right-most address, so a faked left-most value is ignored", () => {
  assert.equal(clientIp("1.2.3.4", 1), "1.2.3.4");
  assert.equal(clientIp("6.6.6.6, 1.2.3.4", 1), "1.2.3.4");
  assert.equal(clientIp("6.6.6.6, 7.7.7.7, 1.2.3.4", 1), "1.2.3.4");
});
test("with two proxies (for example Cloudflare + Coolify) it counts two from the right", () => {
  assert.equal(clientIp("6.6.6.6, 1.2.3.4, 10.0.0.2", 2), "1.2.3.4");
});
test("falls back safely", () => {
  assert.equal(clientIp(null, 1), "local");
  assert.equal(clientIp("", 1), "local");
  assert.equal(clientIp("1.2.3.4", 5), "1.2.3.4");
});
