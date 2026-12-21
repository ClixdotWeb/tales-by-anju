import { test } from "node:test";
import assert from "node:assert/strict";
import { seedDemoAllowed } from "./seedPolicy.ts";

test("demo data is never seeded in production unless SEED_DEMO=true", () => {
  assert.equal(seedDemoAllowed({ NODE_ENV: "production" }), false);
  for (const v of ["", "1", "TRUE", "yes", "false"]) assert.equal(seedDemoAllowed({ NODE_ENV: "production", SEED_DEMO: v }), false, v);
  assert.equal(seedDemoAllowed({ NODE_ENV: "production", SEED_DEMO: "true" }), true);
});
test("development and test databases get demo data", () => {
  assert.equal(seedDemoAllowed({ NODE_ENV: "development" }), true);
  assert.equal(seedDemoAllowed({}), true);
});
