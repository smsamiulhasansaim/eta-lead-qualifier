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

import { summarizeLeads, leadsToJson, normalizeState, sizeBandFor } from "../lib/leads.ts";
test("rank, percentile, quality, channel, checklist", () => {
  const leads = qualifyLeads([base, { ...base, businessName:"Weak Retail", category:"Retail", rating:3.2, reviewCount:4, phone:"", email:"", website:"", address:"" }]);
  assert.equal(leads[0].rank, 1); assert.equal(leads[0].scorePercentile, 100);
  assert.equal(leads[1].rank, 2); assert.ok(leads[0].dataQualityScore > leads[1].dataQualityScore);
  assert.equal(leads[0].outreachChannel, "Email"); assert.equal(leads[1].outreachChannel, "Verify first");
  assert.ok(leads[1].verificationChecklist.length >= 3);
});
test("summary analytics", () => {
  const s = summarizeLeads(qualifyLeads([base, base]));
  assert.equal(s.total, 2); assert.equal(s.duplicates, 1); assert.equal(s.duplicateRate, 50);
  assert.equal(s.tiers.A + s.tiers.D, 2); assert.equal(s.topCategories[0].name, "Plumbing");
});
test("tsv/semicolon import and state names", () => {
  const tsv = parseLeadCsv("name\tcategory\tcity\tstate\trating\treviews\nAcme HVAC\tHVAC\tAustin\tTexas\t4.9\t200");
  assert.equal(tsv[0].state, "TX"); assert.equal(normalizeState("New York"), "NY");
  const semi = parseLeadCsv("name;category;city;state;rating;reviews\nBeta Plumbing;Plumbing;Boise;Idaho;4.7;90");
  assert.equal(semi[0].businessName, "Beta Plumbing"); assert.equal(semi[0].state, "ID");
});
test("json export and size bands", () => {
  const parsed = JSON.parse(leadsToJson(qualifyLeads([base])));
  assert.equal(parsed.summary.total, 1); assert.equal(parsed.leads[0].tier, "A");
  assert.equal(sizeBandFor(0), "Unknown"); assert.equal(sizeBandFor(500), "Large");
});
