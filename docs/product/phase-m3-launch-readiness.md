# M3 — public launch readiness

Version 0.1 · 2026-12-23 · Status: planned (ADR 0005 step 1)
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
