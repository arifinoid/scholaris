# M3 — public launch readiness

Version 0.5 · 2026-12-24 · Status: M3-1, M3-2 and M3-3 verified; scrapers at 10+, catalog 30+
Parent: `ROADMAP.md` milestone **M3 Public launch** — *"Scrape 10+ sources,
push, web, 30+ scholarships"*.

## Why now

Every build phase (0–5) and the Phase 4 carry-over are merged; `main` is at
`a3a35a0`. M4 (admin-ready) is met. **M3 is the one milestone still open**, and
the two remaining criteria are product depth, not code:

| Criteria | Now | Target |
|---|---|---|
| Push | ✅ Expo + VAPID web push (PR #14) | — |
| Web | ✅ `react-native-web`, SEO, deep links | — |
| Scrapers | **10 adapters** (M3-3) | 10+ ✅ |
| Scholarships | **40 rows — 9 `open`, 4 `closed`, 27 `draft`** (M3-2 + M3-3) | 30+ ✅ |

Two facts make this the right next slice rather than Phase 6 growth:

- **The catalog is not publishable yet.** `data/scholarships.seed.json` has 18
  rows with `deadline_at`, `url` and `source_name` all `null`. The research in
  `docs/product/catalog-research.md` filled some of that in but was never written
  back. Its own conclusion: *"No seed row is launch-ready on deadline alone"* —
  4 verified deadlines, 6 partial, 8 unverified.
- **The loop has never been exercised for real.** `scholaris_dev` stops at
  migration `0001_01_01_000023` (no `push_tokens` table), all 17 sources are
  `health_status = unknown`, and `scrape_runs` has **0 rows** — no scrape has ever
  run. Web push shipped verified only against a fake HTTP transport; no real
  browser subscription → push service → notification has happened.

So the slice is part verification, part content.

## Exit criteria

- A scrape runs end to end on a real source and lands rows carrying a `Source`,
  timestamps and a `stale_flag`.
- A real browser subscribes on web, the API stores the subscription, and a real
  web push notification is delivered to it.
- The catalog is published: every row that can be verified against an official
  source carries a deadline and a URL, and the verified ones are no longer
  `draft`; the catalog reaches 30+ rows.
- `docs/qa/qa-gate.md` §2 and §3 hold locally: migrations run from the previous
  schema, and the seed is visible through `GET /api/v1/scholarships`.

## Increments

### M3-1 — Verify the loop end to end (de-risk, no new features)

The point is to find real defects before building on top of them.

- Migrate `scholaris_dev` to head; confirm `push_tokens` exists and the web push
  warning clears once `VAPID_*` is set.
- Boot the API; run a scrape for one source through the real queue/scheduler path
  and inspect the resulting `scrape_runs` row and the rows it upserted.
- Serve `apps/mobile/dist`, open it in a real browser, let the service worker
  register, subscribe with a locally generated VAPID key, POST the subscription,
  then send a real notification through `push.Send` and confirm it renders.
- Record every defect found, ranked. Fix the ones that block the rest.

### M3-2 — Publish the catalog

- Write `catalog-research.md`'s findings back into
  `data/scholarships.seed.json`: `deadline_at`, `url`, `source_name`.
- Set `status: open` **only** where the deadline is verified against an official
  page and is a current cycle; keep `draft` otherwise, but still record a verified
  URL. `verified_at` is already a column, so "verified" needs no new field.
- Add rows to reach 30+, researching each against its official source.
- Re-seed and confirm through `GET /api/v1/scholarships`.

### M3-3 — Grow the scrapers from 4 toward 10+ ✅

- One adapter per official source, each with table-driven parser tests over
  real-HTML fixtures, matching `apps/api/scraper/sources/*_test.go`.
- Run each for real and confirm rows land with a `Source` + timestamps.
- Promote the source's `health_status` off `unknown` once a run succeeds.

Full probe table, per-adapter contract, live read-back and the two defects the
run exposed: `docs/product/phase-m3-3-scrapers.md`.

## M3-1 result — the loop, exercised for real (2026-12-23)

Every claim below is a command that was run and its output read, not an agent
report.

**Migrations and schema.** `go run . migrate` from the previous schema applied
`000022`–`000027`. Verified in Postgres: `push_tokens.token` is `text`,
`push_tokens_user_id_token_unique` is a plain unique index (not a constraint),
and the partial indexes `scrape_runs_pending_source_unique` and
`correction_reports_pending_unique` exist.

**A real scrape, end to end.** `POST /api/v1/admin/sources/19/run` (real HTTP,
real bearer token) → `202` with a pending `scrape_runs` row →
`queue:work --stop-when-empty` on the **database** queue → the `ScrapeSource` job
ran in 1.42 s and fetched stipendiumhungaricum.hu.

| Evidence | Value |
|---|---|
| `scrape_runs` | `status=success`, `fetched=3`, `created=3`, `duration_ms=1410`, `meta={"stale_count":1}` |
| `sources` id 19 | `health_status` `unknown` → **`healthy`**, `last_scraped_at` set |
| new rows | 3 scholarships carrying `source_id`, `external_id`, `url`, `deadline_at`, `last_scraped_at` |
| the seeded row | `stale_flag=true` — the stale detector correctly retired a row the run did not see |

`GET /api/v1/scholarships` returns 21 rows (18 seeded + 3 scraped), every one
with a `source_id` and timestamps — QA gate §3 holds locally.

**The web app in a real browser.** `apps/mobile/dist` served over HTTP, opened in
Chromium (headless, driven by Playwright). The app renders ("Direktori
Beasiswa"), loads the country filter from the API, registers
`/service-worker.js` (`state: activated`), and `GET /api/v1/meta/push` returns
`{"enabled":true,"public_key":…}`. `pushManager.subscribe` with that VAPID key
is reached, then fails with **`AbortError: Registration failed - push service
not available`** — headless Chromium has no FCM push service. A real
subscription therefore cannot be created in this environment; the browser half
of the push path stays covered by `__tests__/web-push.test.ts` (11 tests) and
the server half by `push/web_test.go`.

### Defects found, ranked

1. **Fixed — reseeding left orphan `sources` rows (high).** `findOrCreateSource`
   matched on `scraper_key` only, so when a provider gained an adapter the old
   slug-keyed row became invisible and a second row was created. The orphan was
   dispatched hourly, found no adapter, marked itself `down` and paged the
   admins. Fixed by matching on the provider name, preferring the row that
   already holds the adapter key, and merging same-name orphans (reassigning
   their scholarships first). Commit `ec86186`; two new tests. Local DB went
   21 → 17 sources, 0 orphans, all 18 seeded scholarship still linked.
2. **Fixed in M3-2 — the hourly dispatcher paged the admins for sources with no
   scraper (medium).** `DispatchScrapers` dispatched every active source that was
   due, and `scraper.Run` reports "no adapter" as `HealthDown` plus an admin
   notification. The seed activates all 17 sources while only 4 have adapters,
   so a fresh deploy would record 13 failures and 13 admin notifications **every
   hour**, and show 13 sources as "down" when the truthful state is "never
   scraped". Decision: the dispatcher skips sources with no registered adapter,
   so they stay `unknown` until an adapter exists; the admin run-now action still
   reports the missing adapter, because there the operator asked for it. Red
   test first — `TestDispatchScrapersEnqueuesOnlyDueSources` now seeds an
   `unadapted` source and asserts no job is pushed for it, using real adapter
   keys for the other four.
3. **The documented production API URL contradicts the same-origin deploy
   (medium, open).** `apps/mobile/.env` / `.env.example` tell the web build to
   call `https://api.scholaris.example.com/api/v1`, but `deploy/nixos/scholaris.nix`
   serves the web export and `/api/` on **one** host (ADR 0006), and
   `APP_CORS_ORIGINS` defaults to the Expo dev origins. Following the example
   would either call a host that does not exist or be blocked by CORS. Needs one
   of: build the web app with the same origin, or add the `api.` vhost and an
   explicit allowlist.

### Follow-ups from M3-1

- `push.Send` aborts the remaining recipients on the first web push error
  (carried from PR #14).
- `rule.Max(2000)` counts characters, not bytes (carried from PR #14).
- `deploy/.env.example` still lacks `VAPID_SUBJECT` — the file is
  permission-denied (carried from PR #14).
- The browser half of web push has no automated coverage; a real subscription
  needs a browser with a push service.

## M3-2 result — the catalog is published (2026-12-23)

### What shipped

`data/scholarships.seed.json` grew from 18 to **33 rows**, and
`data/scholarship-details.seed.json` was reconciled with it. The published state,
read back from Postgres after `go run . db:seed`:

| Measure | Value |
|---|---|
| Rows | 33 |
| Status | 9 `open`, 4 `closed`, 20 `draft` |
| Carry a deadline | 13 (every `open` and `closed` row) |
| Carry an official URL | 25 |
| Carry a `verified_at` | 22 |
| Distinct providers / countries | 32 / 31 |
| Levels | 12 `s1`, 19 `s2`, 2 `s3` |

Through the API the dev database reports `meta.total = 36` (33 seeded + the 3
rows the M3-1 real scrape landed), `open = 9`, `closed = 4`, `draft = 23`. All 9
`open` rows carry a deadline after today, a URL and a `verified_at`; a query over
the whole catalog found **0 published rows that are incomplete**.

**The status rule applied.** `open` = an official page was reached and its
published deadline is still in the future; `closed` = an official page was
reached and its published deadline has passed; `draft` = everything else. A URL
is recorded only when the lead reached an official page, and a deadline only when
that page publishes one. The plan's instruction — "set `status: open` only where
the deadline is verified against an official page and is a current cycle" — was
followed exactly. The `announced` status was deliberately not used, because no
row's announcement date was verified.

### Re-verification, not transcription

The December draft was **not** copied into the seed. Every row that carried a
deadline was re-checked against its live official page on 2026-12-23, which
corrected four conclusions:

| Row | December draft | Published | Why |
|---|---|---|---|
| `stipendium-hungaricum` | 2026-01-15 (cycle caveat) | **`open`, 2027-02-01** | `stipendiumhungaricum.hu` now redirects to the DreamApply portal, which announces the 2027/2028 deadline was **extended to 1 Feb 2027, 2 p.m. CET** (22 Dec 2026). The old `/apply/` path 404s. |
| `turkiye-burslari` | Jan 10 – Feb 20, year unstated | **`closed`, 2026-02-20** | Those are the 2026-cycle dates; the cycle has passed and no 2027 call is published. |
| `gks-undergraduate` | deadline unknown | **`closed`, 2026-09-30** | The official 2027 guideline PDF states the application period as 15–30 September 2026. |
| `manaaki-new-zealand` | deadline unknown | **`open`, 2027-03-31** | The official page states the 2027 tertiary intake runs 1–31 March 2027. |

Fifteen new rows were researched the same way. Eight rows whose official domain
could not be reached (`rgs-rusia`, `uzbekistan-campus`, `romania-mfa`,
`azerbaijan-heydar-aliyev`, `kazakhstan-government`, `study-in-iraq`,
`romania-arice`, `world-in-serbia`) were left with a null URL and `draft` rather
than being given a homepage or a non-official URL — the honest state is "not
verified", not "verified against a guess".

### Defect found by the loop — and fixed

**The detail seeder silently reverted the catalog (high).** `db:seed` runs four
seeders in order, and `scholarshipDetails` runs **after** the catalog seeder and
overwrites `deadline_at` and `url` from `data/scholarship-details.seed.json`. That
file still carried the December Stipendium Hungaricum values, so re-seeding
restored `2026-01-15` and the dead `/apply/` URL on top of the corrected catalog
row. It was user-visible: `GET /api/v1/scholarships?status=open` returned the
stale date.

The test suite did not catch it because `details_test.go` asserted the same stale
value — the tests and the data had drifted together.

Fixed by correcting the detail row (deadline, URL, timeline event and its
description), updating the two test assertions, and adding
`TestTheTwoSeedFilesAgreeOnSharedRows` in `database/seeders/seeddata_test.go`,
which loads both files and fails on any shared row whose `deadline_at` or `url`
disagrees. Red first:

```
seeddata_test.go:41: stipendium-hungaricum: catalog deadline 2027-02-01T00:00:00Z, detail seed deadline 2026-01-15T00:00:00Z
seeddata_test.go:46: stipendium-hungaricum: catalog url https://apply.stipendiumhungaricum.hu, detail seed url https://stipendiumhungaricum.hu/apply/
```

After the fix, the dev DB and `GET /api/v1/scholarships/stipendium-hungaricum`
both return `2027-02-01` / `https://apply.stipendiumhungaricum.hu`.

### Gates (run from `apps/api`)

| Gate | Result |
|---|---|
| `gofmt -l .` | clean |
| `go build ./...` | OK |
| `go vet ./...` | OK |
| `go test -count=1 ./...` | **173 passed in 28 packages** (was 147 at M3-2.1) |
| `golangci-lint run` | No issues found |

### M3-2.1 — the dead adapter repaired

The follow-up above was not deferred: it was a live defect that would page the
admins on the next scheduled run, so it was fixed in the same increment.

`stipendiumhungaricum.hu` redirects to `https://apply.stipendiumhungaricum.hu/`,
a DreamApply portal. The call documents are served as `application/pdf`, so the
adapter was rewritten around what the portal does publish: the deadline appears
in a news card on the front page, and the two "Call for Applications" nav links
(`BA/BSc, MA/MSc` and `Doctoral`) name the programmes. `BaseURL()` now returns
the portal, the deadline is parsed from the newest card whose title speaks of a
deadline, and each degree level becomes an item because one deadline covers all
three. A page with no readable deadline is a **hard error**, not a nil write —
a nil scraped deadline would erase a value an admin verified.

`adapterSources["Hungarian Government"].URL` was changed to match, so a fresh
seed no longer writes the dead path.

Reading the saved portal page properly — rather than only running the tests —
then found that **four** news cards carry "deadline" in the title, three of them
reminders about uploading a medical certificate (one dated 8 May 2023). The
parser took the first match, which was right only because the feed happens to be
newest-first. It now prefers a title that also names the application and takes
the latest date among those, so the answer does not depend on feed order; a test
places the medical-certificate reminder ahead of the application post
(`2023-05-08` before the fix, `2027-02-01` after).

Verified against the live portal as `ScholarisBot/1.0`, not only against a
fixture: `POST /api/v1/admin/sources/19/run` → 202, the worker ran
`jobs.ScrapeSource` in 600 ms, the run recorded `success, fetched 3, updated 3`,
the source went `healthy`, and rows 19–21 carry `2027-02-01` /
`https://apply.stipendiumhungaricum.hu/`.

**A second defect surfaced from that run.** `markStale` flagged the published
catalog row of the source (`stale_count: 1`). The catalog publishes one verified
row per provider, while the adapter emits one row per degree level, so the run
could never "touch" the row it could not see and flagged it on every run.
Verified rows are human-owned, so `markStale` now exempts them; the fix has a
red-first test (`TestRunDoesNotFlagAVerifiedRow`). Re-ran the live scrape:
`stale_count` is now 0 and row 3 keeps `stale_flag = false` with its verified
deadline and URL intact.

### M3-3 — ten adapters, verified live (2026-12-24)

Six adapters were added against official provider pages: Swedish Institute
(`si-scholarship`), KAUST, Manaaki New Zealand, Fulbright/AMINEF, Eiffel
(`eiffel-excellence`) and OeAD Ernst Mach (`oead-ernst-mach`, four grants). Nine
more reachable candidate pages were probed and rejected — the deadline lives in a
PDF, behind JavaScript, or is genuinely unpublished. The probe table and the
per-adapter contract are in `docs/product/phase-m3-3-scrapers.md`.

Two defects surfaced only because the sources were run for real:

1. **Slow providers were recorded as down.** `si.se` and `aminef.or.id` accept a
   TCP connection in ~19.6s. The framework's default connect timeout is 10s, so
   every attempt died on the dial — 3 × 10s + 750ms backoff = 30.75s, exactly what
   `scrape_runs.duration_ms` showed. `fetch` now sets `ConnectTimeout(30s)`,
   `Timeout(45s)` and `TotalTimeout(120s)`, pinned by `fetch_test.go` against the
   measured value. The same live fetch then returned in 20.8s.
2. **The seed catalog and the scraper wrote rival rows.** Curated seed rows carry
   no `external_id`, so the scraper's `(source_id, external_id)` lookup missed and
   it added a second, unverified row for a scholarship the catalog already
   published. `seedRecord` now carries an optional `external_id`, nine seed rows
   declare the adapter item they are, and a test parses every adapter fixture to
   confirm the declared identity is one the adapter actually emits.

Live read-back after the fixes: all six sources `success`; the second pass
created 0 rows and skipped what it recognised; a sweep for an unverified row
sharing a verified row's `(source_id, external_id)` returns none.

### Follow-ups from M3-2

1. ~~**The Stipendium Hungaricum adapter is dead (high).**~~ **Fixed 2026-12-23**
   (see the M3-2.1 section below). Remaining follow-up from the same area: the
   deadline is parsed from a news post's prose. Reading the portal's call PDFs
   would make it structural, and that needs a PDF dependency, so it stays out of
   this increment.
2. **Eight catalog rows have no official URL** because their domains are
   unreachable or publish nothing (carried from the research).
3. **`verified_at` is a point-in-time claim.** Three of the four corrections
   above are cycles rolling over; the column records when a human last checked,
   not that the date is still current. The scrapers are the durable answer.
4. **`announced` is unused** — no announcement date was verified, so no row
   claims it. Revisit when a row's announcement is actually published.

## Out of scope (declared, not silent)

- **Phase 6 growth features** — Telegram/WhatsApp bot, statistics dashboard,
  AI-assisted document completeness. Deliberately after M3.
- **Changing the catalog schema** — `Scholarship` already carries `url`,
  `deadline_at`, `source_id`, `verified_at` and `stale_flag`; nothing new is
  needed to publish.
- **Safari macOS web push** — different subscription format (ADR 0008).
- **Fixing the open follow-up queue** — the ~10 items in
  `phase-5-admin-ui.md` §8 stay where they are unless M3-1 surfaces them.

## Decisions to confirm

1. **Order** — verify the loop (M3-1) before publishing content (M3-2), so the
   tooling that will check our own work is proven first.
2. **What "published" means** — `status: open` + `verified_at` set, using the
   existing columns, with `draft` retained as the honest state for anything not
   verified against an official page.
3. **How many new scrapers per increment** — the target is 10+; the first
   increment should prove the loop on the 4 that exist before adding 6 more.

## Test plan (ADR 0005 step 2 — red before green)

- M3-1 is verification, so its evidence is real command output and real rows, not
  new tests — except where it finds a defect, which gets a red test first.
- M3-2: a seeder test that every published row has a deadline, a URL and a
  `source_id` (`TestPublishedSeedRowsAreComplete`), a test that the catalog
  reaches 30+ rows (`TestTheSeedCatalogReachesTheLaunchTarget`), a test that the
  two seed files agree on `deadline_at`/`url` for shared rows
  (`TestTheTwoSeedFilesAgreeOnSharedRows`), and feature tests pinning the API's
  totals and paging.
- M3-3: table-driven parser tests per adapter with real-HTML fixtures, plus a
  feature test that a run lands rows with a `Source` and timestamps.
