# Product Insights — Scholaris Seed Catalog

Version 0.1 · 2026-12-13 · Status: research draft
Inputs: `data/scholarships.seed.json` (18 rows) and `docs/product/catalog-research.md` (verified research, 2026-12-13).
Scope: synthesis and Phase 1 (Directory & Detail) recommendations. Every claim cites the seed row or an official source.

## 1. Catalog snapshot

- 18 seed rows; all `funding: fully`, all `status: draft`, all with `deadline_at`, `url`, `source_name` null. ([seed](../../data/scholarships.seed.json))
- Level split: **11 S1 (undergraduate)**, **7 S2 (graduate)**, **0 S3 (PhD)**. ([seed](../../data/scholarships.seed.json))
- Geography: South Korea (2), Russia, Hungary, Brunei, Türkiye, Taiwan, Uzbekistan, Romania (2), Azerbaijan, Australia, Qatar, New Zealand, Kazakhstan, Malaysia, Iraq, Serbia. Europe and Asia dominate; no UK, US, Canada, Japan, Germany, or France entries. ([seed](../../data/scholarships.seed.json))
- Research verification: **4 of 18** have a verified official URL plus a usable deadline (Stipendium Hungaricum, Türkiye Burslari, Australia Awards, Qatar University); **6** have an official URL but no deadline; **8** are unverified. See `catalog-research.md` §Verification tally.

## 2. Common document patterns

Documents below are only counted where an official source was verified; patterns are therefore indicative, not exhaustive.

| Document | Schemes where verified | Source |
|---|---|---|
| Passport / national ID / KTP / birth certificate | Australia Awards, Stipendium Hungaricum, Qatar University | [AUS](https://australiaawardsindonesia.org/content/34/12/supporting-documents), [SH](https://stipendiumhungaricum.hu/apply/), [QU](https://www.qu.edu.qa/ar/students/admission/scholarships) |
| Academic transcript + degree certificate (certified/notarized, translated) | Australia Awards, Stipendium Hungaricum, Manaaki NZ | [AUS](https://australiaawardsindonesia.org/content/34/12/supporting-documents), [SH](https://stipendiumhungaricum.hu/apply/), [MNZ](https://www.nzscholarships.govt.nz/how-to-apply-for-a-scholarship/) |
| English test result (IELTS/TOEFL/PTE) | Australia Awards, Manaaki NZ | [AUS](https://australiaawardsindonesia.org/content/158/12/general-requirements), [MNZ](https://www.nzscholarships.govt.nz/check-eligibility-criteria/) |
| Curriculum Vitae (English) | Australia Awards | [AUS](https://australiaawardsindonesia.org/content/34/12/supporting-documents) |
| Academic / professional referee reports | Australia Awards (1–2), Qatar University (Talented) | [AUS](https://australiaawardsindonesia.org/content/34/12/supporting-documents), [QU](https://www.qu.edu.qa/ar/students/admission/scholarships) |
| Medical certificate | Stipendium Hungaricum | [SH](https://stipendiumhungaricum.hu/apply/) |
| Personal statement / motivation statement | Stipendium Hungaricum ("Statement for Application") | [SH](https://stipendiumhungaricum.hu/apply/) |
| Nomination / declaration letter | Stipendium Hungaricum (Sending Partner), Australia Awards (GoI), Qatar University (GCC embassy) | [SH](https://stipendiumhungaricum.hu/apply/), [AUS](https://australiaawardsindonesia.org/content/34/12/supporting-documents), [QU](https://www.qu.edu.qa/ar/students/admission/scholarships) |
| Programme-specific evidence | Stipendium Hungaricum (PhD supervisor statement), Australia Awards (PhD university support letter), Qatar University (talent portfolio) | [SH](https://stipendiumhungaricum.hu/apply/), [AUS](https://australiaawardsindonesia.org/content/34/12/supporting-documents), [QU](https://www.qu.edu.qa/ar/students/admission/scholarships) |

**Pattern:** six document types recur across nearly every scheme — (1) identity (passport/ID/KTP), (2) transcript, (3) degree certificate, (4) English test, (5) CV, (6) references. Nomination/declaration letters and medical certificates are scheme-specific but common enough to model as optional. This is the core of a reusable document checklist.

## 3. Common deadline windows

Verified or near-verified deadlines cluster into two windows:

- **Jan–Apr (dominant):** Stipendium Hungaricum (2026-01-15), Türkiye Burslari (Jan 10 – Feb 20), Australia Awards (1 Feb – 28 Apr 2027), Manaaki NZ (reported 1–31 Mar 2027, unverified this session), MIS status window (8 Oct – 31 Dec 2026).
- **Sep–Dec:** GKS-U (2027 notices posted Sep 2026; deadline unknown), Qatar University (11 Oct – 11 Nov 2026), MIS status checking (Oct–Dec 2026).
- **Unknown:** 13 of 18 rows.

Sources: [SH](https://stipendiumhungaricum.hu/apply/), [TB](https://www.turkiyeburslari.gov.tr/calendar), [AUS](https://australiaawardsindonesia.org/content/31/12/important-dates), [MNZ](https://www.nzscholarships.govt.nz/how-to-apply-for-a-scholarship/), [GKS](https://www.studyinkorea.go.kr/ko/notice/scholarshipsList.do?boardSort=3), [QU](https://www.qu.edu.qa/ar/students/admission/scholarships), [MIS](https://biasiswa.mohe.gov.my/INTER/).

**Implication:** most Indonesian-facing deadlines fall in the first four months of the year, so the H-30/H-7/H-1 reminder cadence (PRD §5) will concentrate in Dec–Mar. The directory should surface a "closing soon" ordering by default.

## 4. Eligibility patterns

- **Citizenship:** Australia Awards is explicitly Indonesian-citizen-only and requires residence in Indonesia ([AUS](https://australiaawardsindonesia.org/content/158/12/general-requirements)). Most other schemes are open to all foreign nationals, subject to bilateral agreements (Stipendium Hungaricum) or country quotas (GKS, Russia).
- **Level:** S1-heavy seed (11/18) matches the target user base (undergraduate/fresh grads). But Australia Awards and Manaaki NZ are graduate-only in practice for the Indonesia route ([AUS](https://australiaawardsindonesia.org/content/158/12/general-requirements), [MNZ](https://www.nzscholarships.govt.nz/check-eligible-countries/)); the seed labels both `s2`, which is consistent.
- **Academic thresholds:** Australia Awards GPA 2.9 (Masters) / 3.0 (PhD) on a 4.0 scale, 2.75 for equity groups; Qatar University International Admission requires a 95% high-school average ([AUS](https://australiaawardsindonesia.org/content/158/12/general-requirements), [QU](https://www.qu.edu.qa/ar/students/admission/scholarships)).
- **English thresholds:** a clear 6.0 undergraduate / 6.5 postgraduate split appears in Manaaki NZ and Australia Awards ([MNZ](https://www.nzscholarships.govt.nz/check-eligibility-criteria/), [AUS](https://australiaawardsindonesia.org/content/158/12/general-requirements)).
- **Age:** Manaaki NZ requires 18+ at offer signing with preference under 40 ([MNZ](https://www.nzscholarships.govt.nz/check-eligibility-criteria/)). Age limits for other schemes were not verifiable.
- **Nomination:** several schemes require a third-party nomination (Stipendium Hungaricum Sending Partner, Australia Awards GoI, Qatar GCC embassy), which is a distinct step from the applicant's own submission ([SH](https://stipendiumhungaricum.hu/apply/), [AUS](https://australiaawardsindonesia.org/content/34/12/supporting-documents), [QU](https://www.qu.edu.qa/ar/students/admission/scholarships)).

## 5. Gaps in the seed data

1. **No row is launch-ready.** All 18 have null deadline/url/source; only 4 have a verified deadline after research. The PRD target of "≥30 scholarships at launch" and "≥95% deadline accuracy" cannot be met from this seed alone. ([seed](../../data/scholarships.seed.json), [PRD §7](../PRD.md))
2. **Missing high-demand destinations.** No Japan/MEXT, Germany/DAAD, UK/Chevening, France, US, or Canada entries — all major destinations for Indonesian students. The competitor scan notes DAAD, Campus France, and British Council as authoritative single-country sources that Scholaris would aggregate. ([competitors.md](competitors.md))
3. **No PhD (S3) rows**, despite Australia Awards and Manaaki NZ funding PhDs. ([AUS](https://australiaawardsindonesia.org/content/158/12/general-requirements), [MNZ](https://www.nzscholarships.govt.nz/check-eligible-countries/))
4. **Thin detail fields.** The seed has no documents, steps, timeline, funding breakdown, or eligibility fields — the exact content Phase 1 detail pages require (`ROADMAP.md` Phase 1).
5. **Two rows may be invalid.** `uzbekistan-campus` has no official source found; `romania-arice` points to a trade agency (ARICE), not the Romanian MFA scholarship body. Both risk publishing wrong information. ([catalog-research.md](catalog-research.md) §8, §17)
6. **Verification status is not modeled.** The seed has `status: draft` but no field for "last verified", "verification source", or "unverified fields", which the PRD's attribution/stale-data requirements imply. ([PRD §5](../PRD.md))
7. **Deadline cycle semantics are unclear.** Several schemes publish a rolling annual cycle (Australia Awards now shows the 2028 intake; Stipendium Hungaricum shows a January 2026 date while promoting 2027/28). The seed has a single `deadline_at` with no intake-year or cycle field. ([AUS](https://australiaawardsindonesia.org/content/31/12/important-dates), [SH](https://stipendiumhungaricum.hu/apply/))

## 6. Product recommendations for Phase 1 (Directory & Detail)

1. **Make deadline, official source, and "last verified" mandatory on the detail page, with explicit unknown states.** 13 of 18 seed deadlines are unknown; showing a blank or a guessed date is worse than showing "Deadline not yet published — check official source". Add a `verification_status` (verified / unverified / needs-review) and a `last_verified_at` timestamp. (Grounded: `catalog-research.md` §Verification tally; `PRD.md` §5 must-haves 2 and 9.)
2. **Ship a structured, bilingual document checklist.** Model the six universal documents (identity, transcript, degree certificate, English test, CV, references) as defaults, plus scheme-specific items (medical certificate, nomination letter, supervisor statement, talent portfolio). Pre-populate from `catalog-research.md` for the four verified schemes. (Grounded: §2 document patterns; `PRD.md` §5 must-have 5.)
3. **Add an eligibility pre-check widget.** Capture citizenship, degree level, GPA, English score, and age, then show a clear "eligible / not eligible / unclear" result with the published thresholds (IELTS 6.0/6.5; GPA 2.9/3.0; 95% HS for Qatar). This directly addresses the "eligibility unclear" problem in `PRD.md` §1. (Grounded: §4 eligibility patterns.)
4. **Model the application timeline as structured stages, not prose.** Store open, deadline, evaluation, interview, result, and arrival as separate dated stages. Australia Awards, Türkiye Burslari, and Stipendium Hungaricum all publish stage-level dates. This also feeds the H-30/H-7/H-1 reminder engine in Phase 3. (Grounded: [AUS](https://australiaawardsindonesia.org/content/31/12/important-dates), [TB](https://www.turkiyeburslari.gov.tr/calendar), [SH](https://stipendiumhungaricum.hu/apply/); `PRD.md` §5.)
5. **Default the directory to "closing soon" and add a verification badge.** With most verified deadlines in Jan–Apr, a deadline-sorted default and a visible "verified" vs "unverified" badge turn the freshness gap into a trust feature. (Grounded: §3 deadline windows; `competitors.md` takeaway 2.)
6. **Quarantine or replace unverifiable seed rows; prioritize missing destinations.** Do not publish `uzbekistan-campus` or `romania-arice` until an official source is confirmed. Add Japan/MEXT, Germany/DAAD, UK/Chevening, and France (Campus France) to reach the ≥30 launch target and cover the destinations Indonesian students actually search for. (Grounded: §5 gaps 2 and 5; `competitors.md`.)
7. **Add an intake-year/cycle field to the data model.** A single `deadline_at` is insufficient for rolling annual schemes; store `intake_year` (or `academic_year`) and `cycle_opens_at`/`cycle_deadline_at` so past cycles can be shown as closed and next cycles as upcoming. (Grounded: §5 gap 7.)

## 7. Impact on PRD / Roadmap

- **`PRD.md` §5 (Must):** detail page (item 2) should explicitly require documents, steps, timeline, official source, and a verification/last-verified indicator. Item 9 (auto-scrape) should list the verified official sources from `catalog-research.md` as the Phase 3 priority source list.
- **`PRD.md` §7 (Metrics):** the ≥95% deadline accuracy target is currently unachievable — 14 of 18 seed rows lack a verified deadline. Recommend adding a launch gate: "no scholarship is listed without an official source; unknown deadlines are displayed as unknown, not estimated."
- **`ROADMAP.md` Phase 1:** the API `GET /scholarships/{slug}` schema needs `documents[]`, `steps[]`, `timeline[]`, `eligibility`, `funding`, `verification_status`, and `last_verified_at`, not just the seed's flat fields.
- **`ROADMAP.md` Phase 3:** scraper priority should be the four verified sources plus Taiwan and Manaaki (official sites reachable), not the unverifiable ones.

## 8. Risks

- **Publishing unverified data** would violate the PRD's core value proposition (verifiable, attributed listings). 8 rows are currently unverified.
- **Stale/ambiguous cycles** could show a closed call as open (Stipendium Hungaricum, Türkiye Burslari). The scraper must capture the cycle year.
- **JS-only and bot-protected official sites** (GKS notice board, `rs.gov.ru`) will make scraping fragile; a manual curation fallback is required.
- **Seed quality:** two rows may not correspond to real programs; shipping them would damage trust.

## 9. Open questions

1. What is the official program behind `uzbekistan-campus`, and is `romania-arice` distinct from the Romanian MFA scholarship?
2. Should the seed include PhD (S3) rows, given Australia Awards and Manaaki NZ fund PhDs?
3. Should domestic schemes (LPDP, IISMA) be added later, given the competitor scan identifies no outbound cross-scheme aggregator? (`PRD.md` §3 currently excludes them.)
4. What is the per-user document storage limit? (`PRD.md` §9.)
5. Which intake year should the launch catalog target (2027 vs 2028), given that several schemes already publish the next cycle?
