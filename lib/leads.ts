export type RawLead = {
  id?: string;
  businessName: string;
  category: string;
  city: string;
  state: string;
  rating: number;
  reviewCount: number;
  phone: string;
  email: string;
  website: string;
  address: string;
  source: string;
};

export type ScorePart = {
  label: string;
  points: number;
  max: number;
  reason: string;
};

export type QualifiedLead = RawLead & {
  id: string;
  score: number;
  confidence: "High" | "Medium" | "Low";
  scoreBreakdown: ScorePart[];
  qualityFlags: string[];
  duplicateOf?: string;
  duplicateReason?: string;
  outreachAngle: string;
  tier: "A" | "B" | "C" | "D";
  nextAction: string;
  rank: number;
  scorePercentile: number;
  dataQualityScore: number;
  outreachChannel: "Email" | "Phone" | "Website research" | "Verify first";
  sizeBand: "Unknown" | "Micro" | "Small" | "Established" | "Large";
  verificationChecklist: string[];
  normalizedDomain: string;
  normalizedPhone: string;
};

const categoryFit: Record<string, number> = {
  "HVAC": 15,
  "Plumbing": 15,
  "Pest Control": 14,
  "Landscaping": 13,
  "Roofing": 13,
  "Auto Repair": 12,
  "Dental Clinic": 12,
  "Accounting": 11,
  "Laundromat": 10,
  "Home Cleaning": 10,
  "Restaurant": 5,
  "Retail": 4,
  "Electrical": 14,
  "Garage Door": 13,
  "Tree Service": 12,
  "Cleaning": 10,
  "Veterinary": 11,
  "Physical Therapy": 11,
  "Funeral Home": 12,
  "Self Storage": 10,
  "Car Wash": 9
};

const categoryAliases: Record<string, string> = {
  "hvac contractor": "HVAC", "heating and cooling": "HVAC", "air conditioning": "HVAC",
  "plumber": "Plumbing", "plumbing contractor": "Plumbing",
  "pest control service": "Pest Control", "exterminator": "Pest Control",
  "landscaper": "Landscaping", "lawn care": "Landscaping",
  "roofing contractor": "Roofing", "roofer": "Roofing",
  "auto repair shop": "Auto Repair", "mechanic": "Auto Repair",
  "dentist": "Dental Clinic", "dental": "Dental Clinic",
  "accountant": "Accounting", "cpa": "Accounting",
  "electrician": "Electrical", "electrical contractor": "Electrical",
  "house cleaning": "Home Cleaning", "cleaning service": "Cleaning",
  "vet": "Veterinary", "veterinarian": "Veterinary"
};

export function canonicalCategory(category: string) {
  const key = category.trim().toLowerCase().replace(/[^a-z]+/g, " ").trim();
  if (categoryAliases[key]) return categoryAliases[key];
  const match = Object.keys(categoryFit).find((name) => name.toLowerCase() === key);
  return match ?? category.trim();
}

const chainKeywords = ["national", "franchise", "group inc", "holdings", "corporate", "chain"];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function normalizePhone(phone: string) {
  return phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
}

export function normalizeDomain(website: string) {
  return website
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .split("?")[0];
}

function normalizeName(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(llc|inc|co|company|services|service|the)\b/g, "")
    .trim()
    .replace(/\s+/g, " ");
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function scoreLead(lead: RawLead): { score: number; parts: ScorePart[]; flags: string[] } {
  const parts: ScorePart[] = [];
  const flags: string[] = [];

  const ratingPoints = clamp(Math.round(((lead.rating - 3) / 2) * 18), 0, 18);
  parts.push({
    label: "Customer reputation",
    points: ratingPoints,
    max: 18,
    reason: lead.rating >= 4.5 ? "Strong public rating suggests durable customer demand." : lead.rating >= 4 ? "Solid rating, but not a standout reputation signal." : "Rating is weak or missing, so demand quality needs checking."
  });
  if (!lead.rating) flags.push("Missing rating");
  if (lead.rating > 5) flags.push("Rating above 5 — verify source");

  const reviewPoints = lead.reviewCount >= 300 ? 14 : lead.reviewCount >= 150 ? 12 : lead.reviewCount >= 75 ? 9 : lead.reviewCount >= 30 ? 6 : lead.reviewCount > 0 ? 3 : 0;
  parts.push({
    label: "Review volume",
    points: reviewPoints,
    max: 14,
    reason: lead.reviewCount >= 150 ? "Enough reviews to treat the business as established." : lead.reviewCount >= 30 ? "Some market traction, but still a smaller footprint." : "Low review volume makes scale harder to verify."
  });
  if (lead.reviewCount < 30) flags.push("Low review count");

  const fitPoints = categoryFit[canonicalCategory(lead.category)] ?? 7;
  parts.push({
    label: "ETA category fit",
    points: fitPoints,
    max: 15,
    reason: fitPoints >= 12 ? "Fragmented local service category with repeat-demand characteristics." : fitPoints >= 9 ? "Plausible acquisition category, but fit depends on owner/operator structure." : "Category is less aligned with typical ETA search criteria."
  });

  const phoneDigits = normalizePhone(lead.phone);
  const phoneValid = phoneDigits.length === 10;
  const contactPoints = (phoneValid ? 7 : lead.phone ? 3 : 0) + (isValidEmail(lead.email) ? 5 : 0);
  parts.push({
    label: "Contactability",
    points: contactPoints,
    max: 12,
    reason: contactPoints >= 12 ? "Phone and email are available for direct outreach." : contactPoints > 0 ? "At least one direct contact path is available." : "No reliable direct contact path was provided."
  });
  if (!lead.phone) flags.push("Missing phone");
  else if (!phoneValid) flags.push("Phone may be invalid");
  if (!lead.email) flags.push("Missing email");
  if (lead.email && !isValidEmail(lead.email)) flags.push("Invalid email format");

  const websitePoints = lead.website ? (lead.rating >= 4.3 && lead.reviewCount >= 75 ? 8 : 6) : 2;
  parts.push({
    label: "Digital presence",
    points: websitePoints,
    max: 10,
    reason: lead.website ? "Website exists, so the business has a basic digital footprint to improve." : "No website found; this can be an improvement angle, but verification is weaker."
  });
  if (!lead.website) flags.push("Missing website");

  const ownerSignal = chainKeywords.some((keyword) => lead.businessName.toLowerCase().includes(keyword)) ? 3 : lead.reviewCount >= 40 && lead.reviewCount <= 450 ? 13 : 8;
  parts.push({
    label: "Owner-operator likelihood",
    points: ownerSignal,
    max: 14,
    reason: ownerSignal >= 12 ? "Size and naming suggest a local operator rather than a large chain." : ownerSignal >= 7 ? "Operator structure is unclear from public signals." : "Naming suggests a larger group or chain, which may reduce ETA fit."
  });

  const completenessFields = [lead.businessName, lead.category, lead.city, lead.state, lead.address, lead.source].filter(Boolean).length;
  const completenessPoints = Math.round((completenessFields / 6) * 9);
  parts.push({
    label: "Data completeness",
    points: completenessPoints,
    max: 9,
    reason: completenessPoints >= 8 ? "Core listing fields are complete enough for CRM handoff." : "Some core fields are missing and should be verified before outreach."
  });
  if (!lead.address) flags.push("Incomplete address");
  if (!lead.city || !lead.state) flags.push("Missing location");

  const localPoints = lead.city && lead.state ? 8 : 3;
  parts.push({
    label: "Local market clarity",
    points: localPoints,
    max: 8,
    reason: localPoints === 8 ? "City/state are clear for territory-based sourcing." : "Location is too vague for confident territory targeting."
  });

  const score = clamp(parts.reduce((sum, part) => sum + part.points, 0), 0, 100);
  return { score, parts, flags };
}

function confidenceFor(score: number, flags: string[], duplicate: boolean): QualifiedLead["confidence"] {
  if (duplicate) return "Low";
  if (score >= 72 && flags.length <= 1) return "High";
  if (score >= 50 && flags.length <= 3) return "Medium";
  return "Low";
}

function outreachAngleFor(lead: RawLead, score: number, flags: string[], duplicate: boolean) {
  if (duplicate) return "Verify before outreach: this record appears to duplicate another lead, so confirm the correct listing first.";
  if (!lead.website && lead.rating >= 4.3) return "Strong local reputation but no website found: open with a succession-friendly growth angle around capturing more inbound demand.";
  if (lead.rating >= 4.6 && lead.reviewCount >= 150) return "Established, well-reviewed operator: position the conversation around continuity, team stability, and a clean ownership transition.";
  if (flags.includes("Missing email") && lead.phone) return "Phone-first outreach is best here; keep the first touch short and owner-focused because email is unavailable.";
  if (score >= 75) return "High-priority ETA target: lead with respect for the business they built and a confidential conversation about future ownership options.";
  if (score >= 55) return "Qualified but needs verification: confirm owner involvement, service mix, and whether the business is independently operated.";
  return "Lower priority: verify basic fit first before spending outreach time.";
}

export function tierFor(score: number, duplicate: boolean): QualifiedLead["tier"] {
  if (duplicate) return "D";
  if (score >= 75) return "A";
  if (score >= 60) return "B";
  if (score >= 45) return "C";
  return "D";
}

function nextActionFor(tier: QualifiedLead["tier"], flags: string[]) {
  if (tier === "A") return "Outreach this week — owner-focused first touch.";
  if (tier === "B") return flags.length ? `Verify first (${flags[0].toLowerCase()}), then outreach.` : "Queue for outreach after Tier A.";
  if (tier === "C") return "Research owner/operator structure before outreach.";
  return "Hold — verify basic fit or deduplicate first.";
}

export function sizeBandFor(reviewCount: number): QualifiedLead["sizeBand"] {
  if (!reviewCount) return "Unknown";
  if (reviewCount < 30) return "Micro";
  if (reviewCount < 150) return "Small";
  if (reviewCount <= 450) return "Established";
  return "Large";
}

export function dataQualityFor(lead: RawLead, flags: string[]) {
  const checks = [
    Boolean(lead.businessName), Boolean(lead.category), Boolean(lead.city && lead.state),
    normalizePhone(lead.phone).length === 10, isValidEmail(lead.email), Boolean(lead.website),
    Boolean(lead.address), lead.rating > 0 && lead.rating <= 5, lead.reviewCount >= 30, Boolean(lead.source)
  ];
  const base = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  return clamp(base - (flags.includes("Possible duplicate") ? 20 : 0), 0, 100);
}

export function outreachChannelFor(lead: RawLead, duplicate: boolean): QualifiedLead["outreachChannel"] {
  if (duplicate) return "Verify first";
  if (isValidEmail(lead.email)) return "Email";
  if (normalizePhone(lead.phone).length === 10) return "Phone";
  if (lead.website) return "Website research";
  return "Verify first";
}

export function verificationChecklistFor(lead: RawLead, flags: string[], duplicate: boolean) {
  const items: string[] = [];
  if (duplicate) items.push("Confirm which duplicate listing is the real business");
  if (!isValidEmail(lead.email)) items.push("Find or verify an owner email");
  if (normalizePhone(lead.phone).length !== 10) items.push("Verify a callable phone number");
  if (!lead.website) items.push("Check for a website / Google profile");
  if (lead.reviewCount < 30) items.push("Confirm the business is active and established");
  if (!lead.address || !lead.city || !lead.state) items.push("Complete address and territory");
  items.push("Verify independent ownership before outreach");
  return [...new Set(items)];
}

export type LeadSummary = {
  total: number; averageScore: number; duplicates: number; duplicateRate: number;
  contactable: number; contactableRate: number; clean: number;
  tiers: Record<QualifiedLead["tier"], number>;
  confidence: Record<QualifiedLead["confidence"], number>;
  topCategories: { name: string; count: number }[];
  topLocations: { name: string; count: number }[];
};

export function summarizeLeads(leads: QualifiedLead[]): LeadSummary {
  const countBy = (values: string[]) => [...values.filter(Boolean).reduce((m, v) => m.set(v, (m.get(v) ?? 0) + 1), new Map<string, number>())]
    .map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 5);
  const tiers = { A: 0, B: 0, C: 0, D: 0 } as LeadSummary["tiers"];
  const confidence = { High: 0, Medium: 0, Low: 0 } as LeadSummary["confidence"];
  leads.forEach((l) => { tiers[l.tier] += 1; confidence[l.confidence] += 1; });
  const duplicates = leads.filter((l) => l.duplicateOf).length;
  const contactable = leads.filter((l) => l.outreachChannel === "Email" || l.outreachChannel === "Phone").length;
  const pct = (n: number) => leads.length ? Math.round((n / leads.length) * 100) : 0;
  return {
    total: leads.length,
    averageScore: leads.length ? Math.round(leads.reduce((sum, l) => sum + l.score, 0) / leads.length) : 0,
    duplicates, duplicateRate: pct(duplicates), contactable, contactableRate: pct(contactable),
    clean: leads.filter((l) => !l.qualityFlags.length).length, tiers, confidence,
    topCategories: countBy(leads.map((l) => canonicalCategory(l.category))),
    topLocations: countBy(leads.map((l) => [l.city, l.state].filter(Boolean).join(", ")))
  };
}

export function leadsToJson(leads: QualifiedLead[]) {
  return JSON.stringify({ generatedAt: new Date().toISOString(), summary: summarizeLeads(leads), leads }, null, 2);
}

export function qualifyLeads(rawLeads: RawLead[]): QualifiedLead[] {
  const seenPhone = new Map<string, string>();
  const seenDomain = new Map<string, string>();
  const seenNameCity = new Map<string, string>();
  const seenEmail = new Map<string, string>();
  const seenNames: { id: string; tokens: Set<string>; city: string }[] = [];

  const qualified = rawLeads.map((raw, index) => {
    const id = raw.id || `lead-${index + 1}`;
    const normalizedPhone = normalizePhone(raw.phone);
    const normalizedDomain = normalizeDomain(raw.website);
    const nameCityKey = `${normalizeName(raw.businessName)}|${raw.city.toLowerCase().trim()}`;

    let duplicateOf: string | undefined;
    let duplicateReason: string | undefined;

    if (normalizedPhone && seenPhone.has(normalizedPhone)) {
      duplicateOf = seenPhone.get(normalizedPhone);
      duplicateReason = "Same normalized phone number as an earlier lead.";
    } else if (normalizedDomain && seenDomain.has(normalizedDomain)) {
      duplicateOf = seenDomain.get(normalizedDomain);
      duplicateReason = "Same website domain as an earlier lead.";
    } else if (raw.email && isValidEmail(raw.email) && seenEmail.has(raw.email.trim().toLowerCase())) {
      duplicateOf = seenEmail.get(raw.email.trim().toLowerCase());
      duplicateReason = "Same email address as an earlier lead.";
    } else if (nameCityKey && seenNameCity.has(nameCityKey)) {
      duplicateOf = seenNameCity.get(nameCityKey);
      duplicateReason = "Similar business name in the same city as an earlier lead.";
    } else {
      const tokens = new Set(normalizeName(raw.businessName).split(" ").filter(Boolean));
      const fuzzy = seenNames.find((seen) => {
        if (seen.city !== raw.city.toLowerCase().trim() || !tokens.size || !seen.tokens.size) return false;
        const shared = [...tokens].filter((t) => seen.tokens.has(t)).length;
        return shared / Math.max(tokens.size, seen.tokens.size) >= 0.8;
      });
      if (fuzzy) {
        duplicateOf = fuzzy.id;
        duplicateReason = "Very similar business name in the same city as an earlier lead.";
      }
      seenNames.push({ id, tokens, city: raw.city.toLowerCase().trim() });
    }
    if (raw.email && isValidEmail(raw.email) && !seenEmail.has(raw.email.trim().toLowerCase())) {
      seenEmail.set(raw.email.trim().toLowerCase(), id);
    }

    if (normalizedPhone && !seenPhone.has(normalizedPhone)) seenPhone.set(normalizedPhone, id);
    if (normalizedDomain && !seenDomain.has(normalizedDomain)) seenDomain.set(normalizedDomain, id);
    if (nameCityKey && !seenNameCity.has(nameCityKey)) seenNameCity.set(nameCityKey, id);

    const { score, parts, flags } = scoreLead(raw);
    const qualityFlags = duplicateOf ? [...flags, "Possible duplicate"] : flags;

    return {
      ...raw,
      id,
      score,
      confidence: confidenceFor(score, qualityFlags, Boolean(duplicateOf)),
      scoreBreakdown: parts,
      qualityFlags,
      duplicateOf,
      duplicateReason,
      outreachAngle: outreachAngleFor(raw, score, qualityFlags, Boolean(duplicateOf)),
      tier: tierFor(score, Boolean(duplicateOf)),
      nextAction: nextActionFor(tierFor(score, Boolean(duplicateOf)), qualityFlags),
      rank: 0,
      scorePercentile: 0,
      dataQualityScore: dataQualityFor(raw, qualityFlags),
      outreachChannel: outreachChannelFor(raw, Boolean(duplicateOf)),
      sizeBand: sizeBandFor(raw.reviewCount),
      verificationChecklist: verificationChecklistFor(raw, qualityFlags, Boolean(duplicateOf)),
      normalizedDomain,
      normalizedPhone
    };
  });
  const ranked = [...qualified].sort((a, b) => b.score - a.score || b.reviewCount - a.reviewCount || a.businessName.localeCompare(b.businessName));
  ranked.forEach((lead, i) => {
    lead.rank = i + 1;
    lead.scorePercentile = qualified.length <= 1 ? 100 : Math.round(((qualified.length - 1 - i) / (qualified.length - 1)) * 100);
  });
  return qualified;
}

function detectDelimiter(text: string) {
  const first = text.split(/\r?\n/).find((line) => line.trim()) ?? "";
  const counts = [",", ";", "\t", "|"].map((d) => [d, first.split(d).length - 1] as const);
  return counts.sort((a, b) => b[1] - a[1])[0][1] > 0 ? counts.sort((a, b) => b[1] - a[1])[0][0] : ",";
}

function parseCsvRows(text: string): string[][] {
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && inQuotes && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

const stateNames: Record<string, string> = { alabama:"AL",alaska:"AK",arizona:"AZ",arkansas:"AR",california:"CA",colorado:"CO",connecticut:"CT",delaware:"DE",florida:"FL",georgia:"GA",hawaii:"HI",idaho:"ID",illinois:"IL",indiana:"IN",iowa:"IA",kansas:"KS",kentucky:"KY",louisiana:"LA",maine:"ME",maryland:"MD",massachusetts:"MA",michigan:"MI",minnesota:"MN",mississippi:"MS",missouri:"MO",montana:"MT",nebraska:"NE",nevada:"NV","new hampshire":"NH","new jersey":"NJ","new mexico":"NM","new york":"NY","north carolina":"NC","north dakota":"ND",ohio:"OH",oklahoma:"OK",oregon:"OR",pennsylvania:"PA","rhode island":"RI","south carolina":"SC","south dakota":"SD",tennessee:"TN",texas:"TX",utah:"UT",vermont:"VT",virginia:"VA",washington:"WA","west virginia":"WV",wisconsin:"WI",wyoming:"WY","district of columbia":"DC" };
export function normalizeState(value: string) {
  const v = value.trim();
  return stateNames[v.toLowerCase()] ?? v.toUpperCase();
}

function pick(record: Record<string, string>, keys: string[]) {
  for (const key of keys) {
    if (record[key]) return record[key];
  }
  return "";
}

function parseNumber(value: string) {
  const match = value.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

export function parseLeadCsv(text: string): RawLead[] {
  const rows = parseCsvRows(text);
  if (rows.length < 2) return [];

  const headers = rows[0].map((header) => header.toLowerCase().replace(/[^a-z0-9]+/g, ""));
  return rows.slice(1).map((row, index) => {
    const record: Record<string, string> = {};
    headers.forEach((header, headerIndex) => {
      record[header] = row[headerIndex] || "";
    });

    return {
      id: `import-${index + 1}`,
      businessName: pick(record, ["businessname", "name", "company", "business"]),
      category: pick(record, ["category", "industry", "type"]),
      city: pick(record, ["city", "town", "locality"]),
      state: normalizeState(pick(record, ["state", "province", "region"])),
      rating: parseNumber(pick(record, ["rating", "stars"])),
      reviewCount: Math.round(parseNumber(pick(record, ["reviewcount", "reviews", "review"]))),
      phone: pick(record, ["phone", "phonenumber", "telephone", "mobile", "contactnumber"]),
      email: pick(record, ["email", "emailaddress", "contactemail"]),
      website: pick(record, ["website", "url", "domain"]),
      address: pick(record, ["address", "streetaddress", "fulladdress"]),
      source: pick(record, ["source"]) || "CSV import"
    };
  }).filter((lead) => lead.businessName);
}

function escapeCsv(value: string | number | undefined) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function leadsToCsv(leads: QualifiedLead[]) {
  const headers = [
    "businessName",
    "category",
    "city",
    "state",
    "rating",
    "reviewCount",
    "phone",
    "email",
    "website",
    "address",
    "source",
    "etaFitScore",
    "rank",
    "scorePercentile",
    "dataQualityScore",
    "outreachChannel",
    "sizeBand",
    "tier",
    "nextAction",
    "confidence",
    "qualityFlags",
    "duplicateOf",
    "verificationChecklist",
    "outreachAngle"
  ];

  const lines = leads.map((lead) => [
    lead.businessName,
    lead.category,
    lead.city,
    lead.state,
    lead.rating,
    lead.reviewCount,
    lead.phone,
    lead.email,
    lead.website,
    lead.address,
    lead.source,
    lead.score,
    lead.rank,
    lead.scorePercentile,
    lead.dataQualityScore,
    lead.outreachChannel,
    lead.sizeBand,
    lead.tier,
    lead.nextAction,
    lead.confidence,
    lead.qualityFlags.join("; "),
    lead.duplicateOf || "",
    lead.verificationChecklist.join("; "),
    lead.outreachAngle
  ].map(escapeCsv).join(","));

  return [headers.join(","), ...lines].join("\n");
}
