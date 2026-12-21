#!/usr/bin/env node
// Usage: node scripts/qualify.mjs leads.csv [--json] [--tier A] [--min-score 70]
import { readFileSync } from "node:fs";
import { parseLeadCsv, qualifyLeads, leadsToCsv, leadsToJson, summarizeLeads } from "../lib/leads.ts";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file) { console.error("Usage: node scripts/qualify.mjs <leads.csv> [--json] [--tier A] [--min-score 70]"); process.exit(1); }
const tier = args.includes("--tier") ? args[args.indexOf("--tier") + 1] : null;
const minScore = args.includes("--min-score") ? Number(args[args.indexOf("--min-score") + 1]) : 0;
let leads = qualifyLeads(parseLeadCsv(readFileSync(file, "utf8")));
if (tier) leads = leads.filter((l) => l.tier === tier.toUpperCase());
leads = leads.filter((l) => l.score >= minScore).sort((a, b) => a.rank - b.rank);
if (args.includes("--json")) console.log(leadsToJson(leads));
else { console.error(JSON.stringify(summarizeLeads(leads))); console.log(leadsToCsv(leads)); }
