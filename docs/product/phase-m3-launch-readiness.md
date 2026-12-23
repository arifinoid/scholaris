# M3 — public launch readiness

Version 0.2 · 2026-12-23 · Status: M3-1 verified, M3-2 next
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
| Scrapers | **4 adapters** | 10+ |
| Scholarships | **18 rows, all `draft`** | 30+ |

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

### M3-3 — Grow the scrapers from 4 toward 10+

- One adapter per official source, each with table-driven parser tests over
  real-HTML fixtures, matching `apps/api/scraper/sources/*_test.go`.
- Run each for real and confirm rows land with a `Source` + timestamps.
- Promote the source's `health_status` off `unknown` once a run succeeds.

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
2. **The hourly dispatcher pages the admins for sources that have no scraper
   (medium, open).** `DispatchScrapers` dispatches every active source that is
   due, and `scraper.Run` reports "no adapter" as `HealthDown` plus an admin
   notification. The seed activates all 17 sources while only 4 have adapters,
   so a fresh deploy would record 13 failures and 13 admin notifications **every
   hour**, and show 13 sources as "down" when the truthful state is "never
   scraped". Not fixed here: M3-1 fixes blockers, and this needs a decision
   (skip unadapted sources in the dispatcher vs. seed them inactive vs. a new
   health state). See Follow-ups.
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
  `source_name`; a feature test that `GET /scholarships` returns the published
  rows.
- M3-3: table-driven parser tests per adapter with real-HTML fixtures, plus a
  feature test that a run lands rows with a `Source` and timestamps.
