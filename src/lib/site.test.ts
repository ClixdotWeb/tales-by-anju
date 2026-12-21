import { test } from "node:test";
import assert from "node:assert/strict";
import { policies, sellerDetails, site } from "./site.ts";

test("seller details list only the fields that are filled in", () => {
  const saved = { legalName: site.legalName, gstin: site.gstin, registeredAddress: site.registeredAddress, grievanceOfficer: { ...site.grievanceOfficer } };
  try {
    Object.assign(site, { legalName: "", gstin: "", registeredAddress: "", grievanceOfficer: { name: "", email: "", phone: "" } });
    assert.deepEqual(sellerDetails(), []);
    Object.assign(site, { legalName: "Tales by Anju LLP", gstin: "", registeredAddress: " ", grievanceOfficer: { name: "A. Officer", email: "grievance@example.com", phone: "" } });
    assert.deepEqual(sellerDetails(), [["Legal name", "Tales by Anju LLP"], ["Grievance officer", "A. Officer, grievance@example.com"]]);
  } finally {
    Object.assign(site, saved);
  }
});
test("every policy has its own last-updated date, and there is a cancellation policy", () => {
  assert.ok(policies.some((p) => p.slug === "cancellation"));
  for (const p of policies) assert.match(p.updated, /^\d{4}-\d{2}-\d{2}$/, p.slug);
});
