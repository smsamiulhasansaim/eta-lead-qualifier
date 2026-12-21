"use client";

import { ChangeEvent, useMemo, useRef, useState } from "react";
import { leadsToCsv, leadsToJson, parseLeadCsv, qualifyLeads, summarizeLeads, type QualifiedLead, type RawLead } from "@/lib/leads";
import { sampleLeads } from "@/lib/sampleLeads";

type SortMode = "score" | "rating" | "reviews" | "name" | "quality";

function scoreTone(score: number) {
  if (score >= 75) return "bg-emerald-100 text-emerald-800 ring-emerald-200";
  if (score >= 55) return "bg-amber-100 text-amber-800 ring-amber-200";
  return "bg-rose-100 text-rose-800 ring-rose-200";
}

function confidenceTone(confidence: QualifiedLead["confidence"]) {
  if (confidence === "High") return "bg-teal-50 text-teal-700 ring-teal-200";
  if (confidence === "Medium") return "bg-sky-50 text-sky-700 ring-sky-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

export default function Home() {
  const [rawLeads, setRawLeads] = useState<RawLead[]>(sampleLeads);
  const [datasetName, setDatasetName] = useState("Sample dataset");
  const [importMessage, setImportMessage] = useState("Sample leads loaded. Import a CSV to qualify your own list.");
  const [category, setCategory] = useState("All");
  const [location, setLocation] = useState("");
  const [minScore, setMinScore] = useState(0);
  const [minRating, setMinRating] = useState(0);
  const [hasWebsite, setHasWebsite] = useState(false);
  const [hasContact, setHasContact] = useState(false);
  const [tier, setTier] = useState("All");
  const [hideDuplicates, setHideDuplicates] = useState(false);
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("score");
  const [selected, setSelected] = useState<QualifiedLead | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const qualified = useMemo(() => qualifyLeads(rawLeads), [rawLeads]);
  const categories = useMemo(() => ["All", ...Array.from(new Set(qualified.map((lead) => lead.category).filter(Boolean))).sort()], [qualified]);

  const filtered = useMemo(() => {
    const locationNeedle = location.trim().toLowerCase();
    const rows = qualified.filter((lead) => {
      if (category !== "All" && lead.category !== category) return false;
      if (locationNeedle && !`${lead.city} ${lead.state}`.toLowerCase().includes(locationNeedle)) return false;
      if (lead.score < minScore) return false;
      if (lead.rating < minRating) return false;
      if (hasWebsite && !lead.website) return false;
      if (hasContact && !lead.phone && !lead.email) return false;
      if (tier !== "All" && lead.tier !== tier) return false;
      if (hideDuplicates && lead.duplicateOf) return false;
      if (search.trim() && !`${lead.businessName} ${lead.category} ${lead.city} ${lead.state}`.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    });

    return rows.sort((a, b) => {
      if (sortMode === "rating") return b.rating - a.rating;
      if (sortMode === "reviews") return b.reviewCount - a.reviewCount;
      if (sortMode === "name") return a.businessName.localeCompare(b.businessName);
      if (sortMode === "quality") return b.dataQualityScore - a.dataQualityScore;
      return b.score - a.score;
    });
  }, [qualified, category, location, minScore, minRating, hasWebsite, hasContact, tier, hideDuplicates, search, sortMode]);

  const summary = useMemo(() => summarizeLeads(qualified), [qualified]);
  const metrics = useMemo(() => {
    const total = qualified.length;
    const highConfidence = qualified.filter((lead) => lead.confidence === "High").length;
    const duplicates = qualified.filter((lead) => lead.duplicateOf).length;
    const avgScore = total ? Math.round(qualified.reduce((sum, lead) => sum + lead.score, 0) / total) : 0;
    return { total, highConfidence, duplicates, avgScore };
  }, [qualified]);

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const MAX_CSV_BYTES = 5 * 1024 * 1024;
    const MAX_CSV_ROWS = 10000;
    if (file.size > MAX_CSV_BYTES) {
      setImportMessage("That CSV is too large to qualify in the browser (limit 5 MB). Split it into smaller files and import them one at a time.");
      event.target.value = "";
      return;
    }
    const text = await file.text();
    const parsed = parseLeadCsv(text);
    if (parsed.length > MAX_CSV_ROWS) {
      setImportMessage(`That CSV has ${parsed.length.toLocaleString()} data rows, over the 10,000-row limit. Split it into smaller files and import them one at a time.`);
      event.target.value = "";
      return;
    }
    if (!parsed.length) {
      setImportMessage("No usable leads found. Check that the CSV has a businessName/name column and at least one data row.");
      return;
    }
    setRawLeads(parsed);
    setDatasetName(file.name);
    setSelected(null);
    setImportMessage(`${parsed.length} leads imported from ${file.name}. Scores, duplicates, and quality flags were recalculated.`);
    event.target.value = "";
  }

  function loadSample() {
    setRawLeads(sampleLeads);
    setDatasetName("Sample dataset");
    setSelected(null);
    setImportMessage("Sample leads loaded. Import a CSV to qualify your own list.");
  }

  function exportJson() {
    const blob = new Blob([leadsToJson(filtered)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "eta-qualified-leads.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    const blob = new Blob([leadsToCsv(filtered)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "eta-qualified-leads.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen">
      <section className="bg-ink text-white">
        <div className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-teal-300">Caprae challenge MVP</p>
              <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">ETA Lead Qualifier</h1>
              <p className="mt-4 text-lg leading-8 text-slate-300">
                Turn raw local-business lists into acquisition-ready outreach queues with ETA fit scoring, duplicate detection, verification flags, and CRM-ready export.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => fileInputRef.current?.click()} className="rounded-full bg-teal-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-soft transition hover:bg-teal-300">
                Import CSV
              </button>
              <button onClick={loadSample} className="rounded-full bg-white/10 px-5 py-3 text-sm font-bold text-white ring-1 ring-white/20 transition hover:bg-white/20">
                Load sample
              </button>
              <button onClick={exportCsv} disabled={!filtered.length} className="rounded-full bg-white px-5 py-3 text-sm font-bold text-slate-950 shadow-soft transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50">
                Export filtered CSV
              </button>
              <button onClick={exportJson} disabled={!filtered.length} className="rounded-full bg-white/10 px-5 py-3 text-sm font-bold text-white ring-1 ring-white/20 transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50">
                Export JSON
              </button>
              <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleImport} />
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Dataset" value={datasetName} />
            <Metric label="Leads qualified" value={String(metrics.total)} />
            <Metric label="Average ETA score" value={`${metrics.avgScore}/100`} />
            <Metric label="High confidence" value={String(metrics.highConfidence)} />
          </div>
          <p className="mt-4 text-sm text-slate-300">{importMessage} Duplicates flagged: {metrics.duplicates} ({summary.duplicateRate}%). Contactable: {summary.contactableRate}%. Tiers A {summary.tiers.A} · B {summary.tiers.B} · C {summary.tiers.C} · D {summary.tiers.D}.</p>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-8 lg:grid-cols-[320px_1fr] lg:px-8">
        <aside className="h-fit rounded-3xl bg-white p-5 shadow-soft ring-1 ring-slate-200">
          <h2 className="text-lg font-bold">Searcher filters</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">Prioritize high-fit, contactable, non-duplicate targets before outreach.</p>

          <label className="mt-5 block text-sm font-semibold text-slate-700">Category</label>
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100">
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>

          <label className="mt-5 block text-sm font-semibold text-slate-700">Search</label>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Business, category, city…" className="mt-2 w-full rounded-2xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" />

          <label className="mt-5 block text-sm font-semibold text-slate-700">Priority tier</label>
          <select value={tier} onChange={(event) => setTier(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100">
            {["All", "A", "B", "C", "D"].map((item) => <option key={item}>{item}</option>)}
          </select>

          <label className="mt-5 block text-sm font-semibold text-slate-700">City / state</label>
          <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="e.g. Asheville or NC" className="mt-2 w-full rounded-2xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" />

          <div className="mt-5">
            <div className="flex justify-between text-sm font-semibold text-slate-700"><label htmlFor="min-score">Minimum ETA score</label><span aria-hidden="true">{minScore}</span></div>
            <input id="min-score" type="range" min="0" max="100" value={minScore} aria-label="Minimum ETA score" aria-valuetext={`${minScore} out of 100`} onChange={(event) => setMinScore(Number(event.target.value))} className="mt-2 w-full" />
          </div>

          <div className="mt-5">
            <div className="flex justify-between text-sm font-semibold text-slate-700"><label htmlFor="min-rating">Minimum rating</label><span aria-hidden="true">{minRating.toFixed(1)}</span></div>
            <input id="min-rating" type="range" min="0" max="5" step="0.1" value={minRating} aria-label="Minimum rating" aria-valuetext={`${minRating.toFixed(1)} out of 5`} onChange={(event) => setMinRating(Number(event.target.value))} className="mt-2 w-full" />
          </div>

          <label className="mt-5 flex items-center gap-3 rounded-2xl bg-slate-50 p-3 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={hasWebsite} onChange={(event) => setHasWebsite(event.target.checked)} className="h-4 w-4 accent-teal-700" />
            Has website
          </label>
          <label className="mt-3 flex items-center gap-3 rounded-2xl bg-slate-50 p-3 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={hasContact} onChange={(event) => setHasContact(event.target.checked)} className="h-4 w-4 accent-teal-700" />
            Has phone or email
          </label>
          <label className="mt-3 flex items-center gap-3 rounded-2xl bg-slate-50 p-3 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={hideDuplicates} onChange={(event) => setHideDuplicates(event.target.checked)} className="h-4 w-4 accent-teal-700" />
            Hide duplicates
          </label>

          <label className="mt-5 block text-sm font-semibold text-slate-700">Sort by</label>
          <select value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)} className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100">
            <option value="score">ETA fit score</option>
            <option value="rating">Rating</option>
            <option value="reviews">Review count</option>
            <option value="name">Business name</option>
            <option value="quality">Data quality</option>
          </select>

          <div className="mt-6 rounded-2xl bg-mint p-4 text-sm leading-6 text-teal-900">
            <strong>Demo workflow:</strong> load sample leads, filter to score 70+, open a lead, review the score breakdown, then export the filtered CSV.
          </div>
        </aside>

        <div className="overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-slate-200">
          <div className="flex flex-col gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold">Qualified leads</h2>
              <p className="text-sm text-slate-500">Showing {filtered.length} of {qualified.length} leads. Click a row for score evidence and outreach angle.</p>
            </div>
            <a href="/sample-leads.csv" download className="text-sm font-bold text-teal-700 hover:text-teal-900">Download sample CSV</a>
          </div>

          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Business</th>
                    <th className="px-5 py-3 font-semibold">ETA score</th>
                    <th className="px-5 py-3 font-semibold">Confidence</th>
                    <th className="px-5 py-3 font-semibold">Signals</th>
                    <th className="px-5 py-3 font-semibold">Flags</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((lead) => (
                    <tr key={lead.id} onClick={() => setSelected(lead)} className="cursor-pointer transition hover:bg-teal-50/60">
                      <td className="px-5 py-4">
                        <div className="font-bold text-slate-900">{lead.businessName}</div>
                        <div className="mt-1 text-slate-500">{lead.category} · {lead.city}, {lead.state} · #{lead.rank} · {lead.sizeBand}</div>
                        <div className="mt-1 text-xs text-slate-400">{lead.source}</div>
                      </td>
                      <td className="px-5 py-4"><span className={`inline-flex rounded-full px-3 py-1 text-sm font-bold ring-1 ${scoreTone(lead.score)}`}>{lead.score} · {lead.tier}</span></td>
                      <td className="px-5 py-4"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1 ${confidenceTone(lead.confidence)}`}>{lead.confidence}</span></td>
                      <td className="px-5 py-4 text-slate-600">★ {lead.rating || "—"} · {lead.reviewCount} reviews<br />{lead.phone || "No phone"}{lead.website ? " · Website" : " · No website"}<br />{lead.outreachChannel} · Data quality {lead.dataQualityScore}/100</td>
                      <td className="px-5 py-4">
                        {lead.qualityFlags.length ? lead.qualityFlags.slice(0, 3).map((flag) => <span key={flag} className="mb-1 mr-1 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{flag}</span>) : <span className="text-emerald-700">Clean</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-10 text-center">
              <h3 className="text-lg font-bold">No leads match these filters</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Lower the score/rating thresholds or clear the location filter to see more acquisition targets.</p>
            </div>
          )}
        </div>
      </section>

      {selected ? <LeadDrawer lead={selected} onClose={() => setSelected(null)} /> : null}
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl bg-white/10 p-4 ring-1 ring-white/15">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-300">{label}</div>
      <div className="mt-2 truncate text-2xl font-bold">{value}</div>
    </div>
  );
}

function LeadDrawer({ lead, onClose }: { lead: QualifiedLead; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 p-0 sm:p-5" role="dialog" aria-modal="true">
      <div className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl sm:rounded-3xl">
        <div className="sticky top-0 border-b border-slate-100 bg-white/95 p-5 backdrop-blur">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-700">Lead detail</p>
              <h2 className="mt-2 text-2xl font-bold">{lead.businessName}</h2>
              <p className="mt-1 text-sm text-slate-500">{lead.category} · {lead.city}, {lead.state} · {lead.source}</p>
            </div>
            <button onClick={onClose} className="rounded-full bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-200">Close</button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className={`rounded-full px-3 py-1 text-sm font-bold ring-1 ${scoreTone(lead.score)}`}>ETA score {lead.score}/100 · Tier {lead.tier}</span>
            <span className={`rounded-full px-3 py-1 text-sm font-bold ring-1 ${confidenceTone(lead.confidence)}`}>{lead.confidence} confidence</span>
            {lead.duplicateOf ? <span className="rounded-full bg-rose-100 px-3 py-1 text-sm font-bold text-rose-800 ring-1 ring-rose-200">Possible duplicate</span> : null}
          </div>
        </div>

        <div className="space-y-6 p-5">
          <section>
            <h3 className="font-bold">Outreach angle</h3>
            <p className="mt-2 rounded-2xl bg-teal-50 p-4 text-sm leading-6 text-teal-900">{lead.outreachAngle}</p>
            <p className="mt-2 text-sm font-semibold text-slate-700">Next action: {lead.nextAction}</p>
            <p className="mt-1 text-sm text-slate-600">Rank #{lead.rank} ({lead.scorePercentile}th percentile) · {lead.sizeBand} · Best channel: {lead.outreachChannel} · Data quality {lead.dataQualityScore}/100</p>
            <h4 className="mt-4 font-bold">Verification checklist</h4>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{lead.verificationChecklist.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>

          <section>
            <h3 className="font-bold">Score breakdown</h3>
            <div className="mt-3 space-y-3">
              {lead.scoreBreakdown.map((part) => (
                <div key={part.label} className="rounded-2xl border border-slate-100 p-3">
                  <div className="flex justify-between gap-3 text-sm"><strong>{part.label}</strong><span>{part.points}/{part.max}</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-600" style={{ width: `${Math.round((part.points / part.max) * 100)}%` }} /></div>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{part.reason}</p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-bold">Verification flags</h3>
            {lead.qualityFlags.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                {lead.qualityFlags.map((flag) => <li key={flag}>{flag}</li>)}
                {lead.duplicateReason ? <li>{lead.duplicateReason}</li> : null}
              </ul>
            ) : <p className="mt-2 text-sm text-emerald-700">No major data-quality flags. Still verify ownership and financial fit before outreach.</p>}
          </section>

          <section>
            <h3 className="font-bold">Contact and source</h3>
            <dl className="mt-3 grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-slate-400">Phone</dt><dd>{lead.phone || "—"}</dd>
              <dt className="text-slate-400">Email</dt><dd>{lead.email || "—"}</dd>
              <dt className="text-slate-400">Website</dt><dd className="break-all">{lead.website || "—"}</dd>
              <dt className="text-slate-400">Address</dt><dd>{lead.address || "—"}</dd>
              <dt className="text-slate-400">Rating</dt><dd>{lead.rating || "—"} from {lead.reviewCount} reviews</dd>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
