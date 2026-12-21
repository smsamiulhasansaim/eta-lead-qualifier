# ETA Lead Qualifier

ETA Lead Qualifier is a focused lead-qualification tool for acquisition entrepreneurs and searchers. It turns raw local-business lists into a prioritized outreach queue by scoring ETA fit, flagging weak or duplicate records, explaining each score, and exporting CRM-ready CSV data.

The project was built for the Caprae Capital Full Stack Developer handbook challenge. Instead of cloning a broad lead-generation platform, it improves one high-value workflow: deciding which leads deserve outreach first.

**Live demo:** https://eta-lead-qualifier.vercel.app

![ETA Lead Qualifier dashboard](public/screenshot.png)

## Demo workflow

1. Open the app and use the built-in sample dataset, or import `data/sample-leads.csv`.
2. Filter by category, city/state, minimum ETA score, minimum rating, website presence, and phone/email availability.
3. Click a lead to open the detail drawer.
4. Review the 0–100 ETA fit score, score breakdown, confidence label, verification flags, duplicate reason, and outreach angle.
5. Export the filtered list as a CRM-ready CSV or JSON (with summary analytics).

## Features

- Sample dataset with fictional local-business leads.
- CSV import with flexible header aliases such as `businessName`, `name`, `company`, `reviewCount`, and `reviews`.
- ETA fit scoring from 0–100.
- Score breakdown across reputation, review volume, category fit, contactability, digital presence, owner-operator likelihood, data completeness, and local-market clarity.
- Deduplication detection using normalized phone number, website domain, and similar business name plus city.
- Data-quality and verification flags for missing phone/email/website, invalid email format, low review count, incomplete address, missing location, and possible duplicates.
- Confidence labels: High, Medium, Low.
- Priority tiers A–D with a concrete next action per lead (duplicates are always Tier D).
- Category aliases (e.g. "HVAC Contractor", "plumber") and extra ETA categories (Electrical, Garage Door, Veterinary, and more).
- Messy CSV numbers parse cleanly (`4.8 stars`, `1,234` reviews); invalid phones and ratings above 5 are flagged.
- Duplicate detection also covers shared email and fuzzy business-name matches in the same city.
- Filters for category, city/state, minimum score, minimum rating, website presence, and phone/email availability.
- Lead detail drawer with contact/source data, score evidence, flags, and a rule-based outreach angle.
- CSV export for the currently filtered lead list.
- **v0.3:** batch rank + score percentile, separate 0–100 data-quality score, best outreach channel (Email/Phone/Website research/Verify first), size band from review volume, and a per-lead verification checklist.
- **v0.3:** summary analytics (tier/confidence counts, duplicate & contactable rates, top categories/locations), search + tier filter + hide-duplicates, JSON export with summary, and TSV/semicolon/pipe-delimited import with full state names (`Texas` → `TX`).
- **v0.3 CLI:** qualify a file without the UI — `npm run qualify -- leads.csv --tier A` (add `--json` or `--min-score 70`); summary JSON goes to stderr, ranked CSV/JSON to stdout.

## Setup

Requirements:

- Node.js 20 or newer recommended.
- npm.

Install dependencies:

```bash
npm install
```

Run locally:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Build for production:

```bash
npm run build
npm run start
```

Run tests:

```bash
npm test
```

## CSV format

The importer accepts these columns:

```csv
businessName,category,city,state,rating,reviewCount,phone,email,website,address,source
```

Common aliases are also accepted, including `name`, `company`, `industry`, `reviews`, `phonenumber`, `url`, and `domain`.

## Architecture

### Tech stack

- Next.js App Router
- React
- TypeScript
- Tailwind CSS

### Application structure

- `app/page.tsx` — dashboard UI, filters, import/export controls, lead table, and detail drawer.
- `lib/leads.ts` — CSV parsing, normalization, scoring, deduplication, confidence labels, outreach-angle rules, and CSV export.
- `lib/sampleLeads.ts` — typed sample dataset used by the demo.
- `data/sample-leads.csv` — downloadable/importable sample dataset.
- `public/sample-leads.csv` — same sample CSV served by the app.

### Database design for production

This MVP runs client-side for a fast, reviewable demo. A production version would persist leads in PostgreSQL with Prisma:

- `Lead`: business name, category, city, state, rating, review count, phone, email, website, address, source, normalized phone, normalized domain, ETA score, confidence, duplicate group ID, created/updated timestamps.
- `LeadScorePart`: lead ID, label, points, max points, reason.
- `LeadFlag`: lead ID, flag type, severity, message.
- `ImportBatch`: file name, row count, imported by, created at.

Recommended indexes: category, city/state, ETA score, rating, normalized phone, normalized domain, and duplicate group ID.

### Caching and performance

- Scores and flags are precomputed during import/qualification rather than recalculated for every render.
- Filtering is memoized in the UI for the demo dataset.
- In production, filter queries would run server-side against indexed PostgreSQL fields.
- Frequently used filter combinations could be cached at the API layer or with Redis if lead volume grows.
- CSV export is generated from the filtered result set only, avoiding unnecessary full-dataset serialization.

### Hosting and deployment

The app is designed for Vercel serverless hosting:

1. Push the repository to GitHub.
2. Import the project into Vercel.
3. Use the default Next.js build command: `npm run build`.
4. Add a PostgreSQL database later if persistence is enabled, then run Prisma migrations during deployment.

No external deployment has been performed for this submission package yet.

## Evaluation mapping

- **Business use-case understanding:** The tool prioritizes ETA-relevant local service businesses, owner-operator signals, contactability, and outreach readiness rather than raw scrape volume.
- **UX/UI:** Searchers can import, filter, inspect evidence, and export in one workflow with clear score and confidence cues.
- **Technicality:** The scoring engine normalizes fields, detects duplicates, validates basic contact formats, and explains each score component.
- **Design:** The interface uses a clean dashboard layout, strong hierarchy, score badges, and a detail drawer for evidence without losing list context.
- **Creativity/value-add:** Rule-based outreach angles turn qualified data into a next action for the searcher while avoiding unsupported AI claims.

## Ethical data note

The included sample dataset is fictional. The tool is designed for public, user-provided, or properly licensed business data. It does not bypass CAPTCHAs, access private data, send outreach automatically, or encourage scraping in violation of a source site's terms. Before real outreach, users should verify ownership, contact accuracy, consent requirements, and applicable privacy/anti-spam rules.

## Scope compromises

- No authentication, paid data-provider integrations, CRM sync, or automated email sending in the MVP.
- Persistence is intentionally omitted so reviewers can run the demo immediately; the production database design is documented above.
- Outreach angles are deterministic and rule-based, not generated by an external AI model.
