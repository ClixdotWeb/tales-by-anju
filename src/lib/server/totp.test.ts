import { test } from "node:test";
import assert from "node:assert/strict";
import { base32Decode, base32Encode, newTotpSecret, totpAt, totpUri, verifyTotp } from "./totp.ts";

// RFC 6238 appendix B (SHA1 seed "12345678901234567890"); the RFC shows 8 digits, authenticator apps use the last 6.
const SECRET = base32Encode(Buffer.from("12345678901234567890"));
test("RFC 6238 test vectors", () => {
  assert.equal(SECRET, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  assert.equal(totpAt(SECRET, Math.floor(59 / 30)), "287082");
  assert.equal(totpAt(SECRET, Math.floor(1111111109 / 30)), "081804");
  assert.equal(totpAt(SECRET, Math.floor(1234567890 / 30)), "005924");
  assert.equal(totpAt(SECRET, Math.floor(2000000000 / 30)), "279037");
});
test("base32 round trip", () => {
  const b = Buffer.from([0, 1, 2, 250, 255, 77]);
  assert.deepEqual(base32Decode(base32Encode(b)), b);
  assert.equal(newTotpSecret().length, 32);
});
test("codes: one step of drift, no replay, wrong codes refused", () => {
  const now = 1234567890 * 1000;
  const step = Math.floor(now / 30_000);
  assert.equal(verifyTotp(SECRET, "005924", { now }), step);
  assert.equal(verifyTotp(SECRET, totpAt(SECRET, step - 1), { now }), step - 1, "30 s slow clock");
  assert.equal(verifyTotp(SECRET, totpAt(SECRET, step - 2), { now }), null, "too old");
  assert.equal(verifyTotp(SECRET, "005924", { now, lastStep: step }), null, "already used");
  assert.equal(verifyTotp(SECRET, "123456", { now }), null);
  assert.equal(verifyTotp(SECRET, "12345", { now }), null);
  assert.equal(verifyTotp(SECRET, "005 924", { now }), step, "spaces are fine");
  assert.match(totpUri(SECRET, "admin@example.com"), /^otpauth:\/\/totp\/Tales%20by%20Anju%3Aadmin%40example\.com\?secret=GEZ/);
});
