# ETA Fit Scoring Rubric

Each lead gets an ETA fit score from 0–100. The score is the sum of eight
components, each with its own maximum. The breakdown is shown for every lead
in the detail drawer, so a score can always be explained. The rules below
mirror `lib/leads.ts` (`scoreLead`); if the code and this document disagree,
the code wins and this document should be updated.

## Components (max 100)

| Component | Max | How it is calculated |
| --- | --- | --- |
| Customer reputation | 18 | From the public rating: `((rating − 3) / 2) × 18`, clamped to 0–18. A 4.5+ rating earns the full 18. |
| Review volume | 14 | ≥300 reviews: 14; ≥150: 12; ≥75: 9; ≥30: 6; 1–29: 3; 0: 0. |
| ETA category fit | 15 | See the category table below. |
| Contactability | 12 | Phone present: 7; valid email present: 5. |
| Digital presence | 10 | Website present: 6, or 8 when rating ≥ 4.3 and reviews ≥ 75. No website: 2. |
| Owner-operator likelihood | 14 | Name contains a chain keyword (national, franchise, group inc, holdings, corporate, chain): 3. Otherwise 13 when review count is 40–450, else 8. |
| Data completeness | 9 | Proportion of six core fields present (business name, category, city, state, address, source), scaled to 9. |
| Local market clarity | 8 | City and state both present: 8; otherwise 3. |

## Category fit

| Category | Points |
| --- | --- |
| HVAC, Plumbing | 15 |
| Pest Control | 14 |
| Landscaping, Roofing | 13 |
| Auto Repair, Dental Clinic | 12 |
| Accounting | 11 |
| Laundromat, Home Cleaning | 10 |
| Restaurant | 5 |
| Retail | 4 |
| Any other category | 7 |

## Confidence labels

| Label | Rule |
| --- | --- |
| High | Score ≥ 72 and at most 1 quality flag. |
| Medium | Score ≥ 50 and at most 3 quality flags. |
| Low | Anything else — including every lead flagged as a duplicate, whatever its score. |

## Quality flags

Flags are raised alongside the score and count toward the confidence label:

- Missing rating, missing phone, missing email, invalid email format.
- Missing website, low review count (under 30).
- Incomplete address, missing location (city or state).
- Possible duplicate of another lead.

## Worked example

A dental clinic rated 4.6 with 180 reviews, phone and email on file, a
website, 40–450 reviews, all six core fields, and a clear city/state:

- Reputation: 14 (rating 4.6 → `((4.6 − 3) / 2) × 18 ≈ 14`)
- Review volume: 12 (≥150)
- Category fit: 12 (Dental Clinic)
- Contactability: 12 (phone + valid email)
- Digital presence: 8 (website, rating ≥ 4.3 and reviews ≥ 75)
- Owner-operator: 13 (180 reviews, in the 40–450 band)
- Completeness: 9 (all fields present)
- Local clarity: 8 (city and state present)

Total: **88**, High confidence (≥ 72, no flags).

## Priority tiers

| Tier | Rule | Next action |
| --- | --- | --- |
| A | Score ≥ 75, not a duplicate | Outreach this week |
| B | Score 60–74 | Verify flags, then outreach |
| C | Score 45–59 | Research owner/operator first |
| D | Score < 45 or any duplicate | Hold / deduplicate |

Category aliases (HVAC Contractor, plumber, exterminator, …) canonicalize
before scoring. A phone that is not 10 digits earns partial contact points
and a "Phone may be invalid" flag; a rating above 5 is flagged for source
verification.

## v0.3 derived fields

- **Rank / percentile:** leads ranked by score (ties: reviews, then name); percentile 100 = top of batch.
- **Data-quality score (0–100):** share of 10 checks passed (name, category, city+state, valid phone, valid email, website, address, sane rating, ≥30 reviews, source), minus 20 for duplicates. Independent of ETA fit — a great business can have poor data.
- **Outreach channel:** Email if valid email, else Phone if 10-digit phone, else Website research, else Verify first (duplicates always Verify first).
- **Size band:** Unknown 0 reviews, Micro <30, Small 30–149, Established 150–450, Large >450.
- **Verification checklist:** concrete checks generated from the lead's own flags; always ends with verifying independent ownership.
