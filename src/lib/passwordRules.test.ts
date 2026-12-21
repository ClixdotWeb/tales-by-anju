import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_ADMIN_PASSWORD, MIN_PASSWORD, minPasswordFor } from "./passwordRules.ts";

test("admins need at least 12 characters, customers 8", () => {
  assert.equal(MIN_ADMIN_PASSWORD, 12);
  assert.equal(minPasswordFor("admin"), 12);
  assert.equal(minPasswordFor("customer"), MIN_PASSWORD);
  assert.equal(minPasswordFor(undefined), MIN_PASSWORD);
});
