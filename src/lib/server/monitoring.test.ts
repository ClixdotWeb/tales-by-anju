import { test } from "node:test";
import assert from "node:assert/strict";
import { scrub, sentryEnabled } from "./monitoring.ts";

test("Sentry is on only when SENTRY_DSN is set", () => {
  assert.equal(sentryEnabled({}), false);
  assert.equal(sentryEnabled({ SENTRY_DSN: "" }), false);
  assert.equal(sentryEnabled({ SENTRY_DSN: "   " }), false);
  assert.equal(sentryEnabled({ SENTRY_DSN: "https://key@o1.ingest.sentry.io/1" }), true);
});

test("query parameters and email addresses never reach Sentry", () => {
  const msg = 'Failed query: insert into "enquiries" ("id", "data") values ($1, $2)\nparams: abc,{"name":"A","email":"meera@example.com","phone":"+91 90000"}';
  const out = scrub(msg);
  assert.equal(out, 'Failed query: insert into "enquiries" ("id", "data") values ($1, $2)\nparams: [removed]');
  assert.equal(scrub("could not send to meera.k+shop@gmail.co.uk now"), "could not send to [email] now");
  assert.equal(scrub("plain message"), "plain message");
});
