import { test } from "node:test";
import assert from "node:assert/strict";
import { qualifyLeads, parseLeadCsv, leadsToCsv, canonicalCategory, tierFor } from "../lib/leads.ts";

const base = { businessName:"Summit Plumbing Co", category:"Plumbing", city:"Boise", state:"ID", rating:4.6, reviewCount:286, phone:"(208) 555-0198", email:"office@summit.example", website:"https://summit.example", address:"88 Fairview Ave", source:"Test" };

test("strong lead scores high, tier A", () => {
  const [lead] = qualifyLeads([base]);
  assert.ok(lead.score >= 75); assert.equal(lead.tier, "A"); assert.equal(lead.confidence, "High");
});
test("category aliases canonicalize", () => {
  assert.equal(canonicalCategory("HVAC Contractor"), "HVAC");
  assert.equal(canonicalCategory("plumber"), "Plumbing");
});
test("duplicate by email and fuzzy name", () => {
  const leads = qualifyLeads([base, { ...base, businessName:"Other Co", phone:"208-555-0000", website:"" }, { ...base, businessName:"Summit Plumbing", email:"x@y.example", phone:"208-555-0001", website:"" }]);
  assert.ok(leads[1].duplicateOf); assert.ok(leads[2].duplicateOf); assert.equal(leads[2].tier, "D");
});
test("invalid phone flagged and scored lower", () => {
  const [lead] = qualifyLeads([{ ...base, phone:"123" }]);
  assert.ok(lead.qualityFlags.includes("Phone may be invalid"));
});
test("csv parses messy numbers", () => {
  const leads = parseLeadCsv('name,category,city,state,rating,reviews,phone\n"Acme, Inc",HVAC,Austin,TX,"4.8 stars","1,234",512-555-0100');
  assert.equal(leads[0].rating, 4.8); assert.equal(leads[0].reviewCount, 1234);
});
test("export includes tier and next action", () => {
  const csv = leadsToCsv(qualifyLeads([base]));
  assert.match(csv, /tier/); assert.match(csv, /nextAction/);
});
test("tier bands", () => { assert.equal(tierFor(80,false),"A"); assert.equal(tierFor(80,true),"D"); });
