import { test } from "node:test";
import assert from "node:assert/strict";
import { jsonLd } from "./jsonld.ts";

test("text that could close the script tag is escaped but still parses back the same", () => {
  const data = { description: "</script><script>alert(1)</script> & <b>x</b>" };
  const out = jsonLd(data);
  assert.ok(!out.includes("<"), out);
  assert.deepEqual(JSON.parse(out), data);
});
