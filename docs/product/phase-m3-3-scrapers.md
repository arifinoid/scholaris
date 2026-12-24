# M3-3 — growing the scraper set

Version 0.2 · 2026-12-24 · Status: complete
Parent: `ROADMAP.md` milestone **M3 Public launch** — *"Scrape 10+ sources,
push, web, 30+ scholarships"*.

The milestone needs 10+ scrapable sources. Four adapters shipped (Stipendium
Hungaricum, Australia Awards, Study in Korea, Türkiye Burslari), so M3-3 adds
six more against official provider pages.

## Method: probe first, then write

An adapter that cannot be verified against the live page is worthless — it
would mark the source `down` and page the admins. So every candidate was fetched
first as `ScholarisBot/1.0 (+https://github.com/arifinoid/scholaris)` and only the
pages that are reachable **and** publish a deadline in server-rendered HTML were
adopted.

| Provider | Official page | HTTP | Parses? |
|---|---|---|---|
| Swedish Institute (SISGP) | `si.se/.../swedish-institute-scholarships-for-global-professionals/` | 200 | yes — "between 8-24 February 2027" |
| KAUST | `admissions.kaust.edu.sa/how-to-apply/admission-timelines` | 200 | yes — admissions table |
| Manaaki NZ | `nzscholarships.govt.nz/international-tertiary-students/` | 200 | yes — "close on 31 March 2027" |
| Fulbright / AMINEF | `aminef.or.id/.../fulbright-masters-degree-scholarship/` | 200 | yes — "February 15, 2027" |
| Eiffel / Campus France | `campusfrance.org/en/eiffel-scholarship-program-of-excellence` | 200 | yes — "January 6, 2027 included" |
| OeAD — Ernst Mach | `oead.at/.../ernst-mach-grant` | 200 | yes — four grants, year-less closing dates |
| VLIR-UOS | `vliruos.be/get-funded/study-scholarships` | 200 | no — the page carries no dates; the programme list lives elsewhere |
| swissGSE | `sbfi.admin.ch/.../swiss-government-excellence-scholarships-at-a-glance` | 200 | no — the country deadline list is a PDF download |
| OeAD grant database | `oead.at` | 200 | no — a link list, no deadlines inline |
| DAAD | `daad.de/en/study-and-research-in-germany/scholarships/` | 200 | no — JavaScript shell |
| Chevening | `chevening.org` | **403** | no — bot-protected |
| SINGA (A\*STAR) | `singa.a-star.edu.sg` | timeout | no |
| ICCR | `iccr.gov.in` | 200 | no — no dates on the schemes page |
| MEXT | `studyinjapan.go.jp/.../mext-scholarships/` | 200 | no — no dates |
| MAECI | `studyinitaly.esteri.it/ListaBandi` | 200 | no — the 2025-26 call is closed, the next is unpublished |
| TIPP | `tica-thaigov.mfa.go.th/en/content/tipp2027` | 200 | no — the course table has no dates |
| Qatar University | `qu.edu.qa/.../scholarships` | 200 | no — Arabic-only prose |
| rs.gov.ru | `rs.gov.ru/en/` | 200 | no — JavaScript shell |
| Kazakhstan, Azerbaijan, Romania, Serbia | — | 403 / timeout | no |

**Nine of the fourteen reachable pages are not adoptable.** The blocker is
usually that the deadline lives in a PDF, behind JavaScript, or is genuinely not
published yet — not that the fetch fails.

## The one shared change

`OeAD` states its closing dates without a year ("1st March", "December 1st"), and
`Parse` has no clock to resolve them against. `scraper/sources/sources.go` gains
an optional `Dated` interface; `Fetch` prefers it and passes `date.Now(ctx)`.
Every other adapter is unaffected because `Parser` stays the default.

## Per-adapter contract

Each adapter owns one provider page and registers under one `scraper_key` that
the seeder maps to the catalog's provider name.

| Key | Provider (seed name) | Items | Deadline |
|---|---|---|---|
| `si-scholarship` | Swedish Institute | 1 | 2027-02-24 |
| `kaust` | King Abdullah University of Science and Technology (KAUST) | 2 | 2026-09-27 (Round 1) · 2027-01-03 (Round 2) |
| `manaaki-new-zealand` | New Zealand Government | 1 | 2027-03-31 |
| `fulbright-indonesia` | U.S. Department of State / AMINEF | 1 | 2027-02-15 |
| `eiffel-excellence` | French Ministry for Europe and Foreign Affairs (Campus France) | 1 | 2027-01-06 |
| `oead-ernst-mach` | OeAD — Austrian Agency for Education and Internationalisation | 4 | 2027-03-01 (ASEA-UNINET) + 3 year-less |

Rules every adapter follows:

- The fixture is the exact byte stream `ScholarisBot` received, saved under
  `scraper/sources/testdata/<key>.html`. Tests parse the fixture, never the
  network.
- A page that no longer yields a readable deadline is an **error**, not a nil
  write — a nil scraped deadline would erase a value an admin verified.
- The parser reads the page's structure, not a hard-coded date, so a new cycle
  is picked up without a code change.
- All code, comments and test titles in English.

## Result

Ten adapters are registered — the four that shipped plus six new ones. Every gate
was re-run from `apps/api` after the last edit:

```
gofmt -l .        clean
go build ./...    clean
go vet ./...      clean
go test ./...     173 passed in 28 packages
golangci-lint run No issues found
```

Each new source was seeded, then run through the real admin endpoint and the real
queue worker. `POST /api/v1/admin/sources/{id}/run` returned 202 for all six;
`queue:work --stop-when-empty` processed them; `scrape_runs` reads back:

| Source id | Key | Run | Fetched | Created | Updated | Skipped |
|---|---|---|---|---|---|---|
| 12 | `manaaki-new-zealand` | success | 1 | 0 | 0 | 1 |
| 24 | `eiffel-excellence` | success | 1 | 0 | 0 | 1 |
| 26 | `oead-ernst-mach` | success | 4 | 3 | 0 | 1 |
| 27 | `si-scholarship` | success | 1 | 0 | 0 | 1 |
| 29 | `fulbright-indonesia` | success | 1 | 0 | 0 | 1 |
| 35 | `kaust` | success | 2 | 0 | 0 | 2 |

`created=0` on the second pass is the point: the first pass created the rows, and
the rerun recognised them instead of writing copies. The catalog now holds one row
per scholarship — `eiffel-excellence` 1, `fulbright-indonesia` 1,
`manaaki-new-zealand` 1, `si-scholarship` 1, `kaust` 2, `oead-ernst-mach` 4 — and a
sweep for an unverified row sharing a verified row's `(source_id, external_id)`
returns no rows.

### Two defects the live run exposed

**1. A slow provider was recorded as down.** `si.se` and `aminef.or.id` both
accept a TCP connection in ~19.6s and then answer 200. The framework's default
connect timeout is 10s, so all three attempts died on the dial: 3 × 10s + 750ms of
backoff = 30.75s, which is exactly what `scrape_runs.duration_ms` recorded. The
response timeout was never the constraint. `scraper/sources/sources.go` now sets
`ConnectTimeout(30s)`, `Timeout(45s)` and `TotalTimeout(120s)`, and
`fetch_test.go` pins all three against the measured 20s so the budget cannot
silently shrink back. After the change the same live fetch returns in 20.8s with
one item.

**2. The seed catalog and the scraper wrote rival rows.** The curated seed
publishes verified rows with no `external_id`; the scraper identifies rows by
`(source_id, external_id)` and then by slug. Neither matched, so every adapter run
added a second, unverified row alongside the curated one — `sisgp` next to
`si-scholarship-sisgp`, `eiffel-excellence` next to
`eiffel-excellence-eiffel-excellence`. `seedRecord` now carries an optional
`external_id`, nine seed rows declare the adapter item they are, and
`TestSeededAdapterRowsCarryAnAdapterIdentity` parses every adapter fixture and
fails if a declared identity is not one the adapter actually emits (or if a
single-item adapter's row declares none). The defect predates M3-3 —
`stipendium-hungaricum` and `study-in-korea` already had rival rows — so the
remaining programme-level rows are recorded as a follow-up rather than silently
left.

### Follow-ups

- `stipendium-hungaricum` and `turkiye-burslari` each publish one programme-level
  verified row while their adapters emit three and five items. There is no single
  item for that row to claim, so it still collects unverified rivals. Deciding
  whether the programme row or the item rows are the catalog of record is a
  product call.
- Several providers still publish deadlines in prose that the adapter reads with a
  regular expression (`si.se`, `manaaki`, `fulbright`, `eiffel`, `oead`). A page
  rewrite breaks the adapter; the sanity check turns that into a degraded source
  rather than a wrong deadline, but the regex is still a maintenance point.
- `kaust` emits a round whose deadline (2026-09-27) has already passed. It is
  published as a draft; whether past rounds should be withheld is undecided.
- `Slugify` does not collapse repeated dashes, so an unrecognised OeAD grant
  heading yields slugs like `oead-ernst-mach-ernst-mach-grant---some-future-scheme`.
- Nine reachable candidate pages remain unadoptable (PDF-only, JavaScript-only,
  bot-protected, or no published deadline). See the probe table above.
