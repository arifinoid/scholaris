# Phase 5 follow-up — hardening slice

Version 1.0 · 2026-12-17 · Status: shipped (ADR 0005 delivery loop)
Parent: `docs/product/phase-5-admin-ui.md` §8. Four items declared open in PR #12,
taken together because they are small, fresh and independently verifiable.

Closes §8 items **3, 5 and 13** fully and **4** partially (residue noted there and
below).

## Why now

PR #12 shipped the console with a declared list of 15 follow-ups. These four are
the ones a reviewer would call *defects* rather than *missing features*: two
missing database constraints, one PII over-exposure, one list that silently
truncates.

## Scope

### 1. One pending scrape run per source

`POST /admin/sources/{id}/run` inserts a `pending` run and then dispatches the
job. Nothing stops two concurrent calls from inserting two pending runs and
dispatching two jobs, so one source can be scraped twice at once and one run is
never adopted.

- Migration: partial unique index on `scrape_runs (source_id) where status =
  'pending'`.
- `SourcesRun`: on a unique violation, adopt the pending run that already exists
  and return it with `202` instead of failing. "Run now" becomes idempotent and
  only one job is ever dispatched.
- `scraper.adoptRun` already reclaims an orphaned pending run, so a run left
  behind by a failed dispatch is picked up by the next trigger rather than
  stranded.

### 2. One pending report per (user, scholarship, field)

`ReportStore` checks for a pending duplicate in the handler and returns 409. Two
simultaneous requests both pass the check and both insert.

- Migration: partial unique index on `correction_reports (user_id,
  scholarship_id, field) where status = 'pending'`.
- `ReportStore`: map the unique violation to the same 409 the check produces.

### 3. Do not serialize the reporter's account

`ReportsIndex` and `ReportsShow` eager-load `user` and hand back the whole
`models.User`, so every admin receives the reporter's email, `email_verified_at`,
`google_id`, `locale` and `role`. The moderation screen shows the name only.

- Project a reporter summary (`id`, `name`) in both handlers.
- Drop `email` from `AdminReport` in `apps/mobile/src/api/types.ts` and remove the
  email line from `AdminReportDetailScreen` (TECH_SPEC §5: one contract, two
  artifacts — they change in the same commit).

### 4. Paginate the scrape-run and report lists

Both screens request `per_page: 50` once and never ask for page 2, so an admin
sees a silent truncation once a source has more than 50 runs.

- `useScrapeRuns` / `useReports` → `useInfiniteQuery` with `getNextPageParam`,
  mirroring `useAdminScholarships`; both screens flatten `data.pages` and add
  `onEndReached`.

## Out of scope (declared, not silent)

- **Atomic claim in `scraper.adoptRun`** — a scheduled job and a manual "run now"
  can still both read the same pending run before either sets `running`. Requires
  `update ... where status = 'pending' returning *`. Consequence is bounded:
  `upsert` keys on `external_id`, so a double run is wasteful, not corrupting.
- **`SourcesRun` dispatch failure** — leaves a pending row behind. See the
  follow-up below: the hourly schedule reclaims it, but a manual retry in the
  meantime adopts it and returns `202` without queueing any work.
- The remaining items in `phase-5-admin-ui.md` §8.

## Test plan (ADR 0005 step 2 — red before green)

Backend (`apps/api/tests/feature`):

- `scraper_test.go`: a source that already has a pending run answers `POST
  /admin/sources/{id}/run` with `202` and the **same** run id, and no second
  `scrape_runs` row is written.
- `reports_test.go`: a direct duplicate insert is rejected by the database (not
  just by the handler), a different field is still reportable, and
  `TestADuplicatePendingReportIsRejected` keeps the 409 over HTTP.
- `admin_reports_test.go`: `GET /admin/reports/{id}` exposes `data.user.name` and
  not `data.user.email`; `reports_test.go` pins the same for the list.

Mobile (`apps/mobile/__tests__`):

- `admin-reports.test.tsx`: the detail screen renders the reporter's name and
  never their email.
- `admin-scrape-runs.test.tsx` / `admin-reports.test.tsx`: scrolling to the end
  fetches page 2 and the rows from both pages render.

## Docs

- `phase-5-admin-ui.md` §8 — mark items 3, 4, 5 and 13 closed, with the residue
  noted.

## Shipped

**Backend** (`apps/api`)

- `0001_01_01_000025_add_pending_scrape_run_constraint` — partial unique index
  `scrape_runs (source_id) where status = 'pending'`.
- `0001_01_01_000026_add_pending_report_constraint` — partial unique index
  `correction_reports (user_id, scholarship_id, field) where status = 'pending'`.

Both migrations first delete pre-existing duplicates, keeping the newest pending
row per key. Without that, `CREATE UNIQUE INDEX` aborts the deploy on any install
that raced before the index existed — verified on a scratch database: two
pending rows for one key → `ERROR: could not create unique index ... Key
(source_id)=(1) is duplicated`; after the delete, both indexes build and only the
newest pending row survives. The newest is also the row `scraper.adoptRun` picks
(`OrderByDesc("id")`), so the delete discards nothing a worker would have used.
- `SourcesRun` adopts the existing pending run on a unique violation and returns
  it with `202` without dispatching a second job.
- `ReportStore` maps a unique violation to the same `409` as its pre-check.
- `ReportsIndex`, `ReportsShow` and `ReportsUpdate` project a reporter summary
  (`id`, `name`); `PATCH` is included so no admin route serializes a full `User`.

**Mobile** (`apps/mobile`)

- `useScrapeRuns` / `useReports` are `useInfiniteQuery` hooks with
  `getNextPageParam`; both screens flatten `data.pages` and wire `onEndReached`
  (threshold `0.5`), mirroring `AdminScholarshipsScreen`.
- `AdminReport.user` is `{ id, name }`; `AdminReportDetailScreen` no longer
  renders an email.

## Verification

Backend, from `apps/api`:

```
gofmt -l .                       → no output
go build ./...                   → ok
go vet ./...                     → ok
go test -count=1 ./...           → ok  app/tests/feature 5.930s
                                       app/scraper 0.245s
                                       app/scraper/sources 0.130s
                                       app/commands 0.009s
                                       app/jobs 0.010s
golangci-lint run                → No issues found
```

Mobile, from the monorepo root:

```
bun run typecheck:mobile         → Exited with code 0
bun run lint:mobile              → All matched files use Prettier code style!
bun run test:mobile              → Test Suites: 30 passed, 30 total
                                   Tests:       211 passed, 211 total (16.51s)
bun run build:web                → Exported: dist / Exited with code 0
```

`test:mobile` was green on three separate full runs. Jest prints "A worker process
has failed to exit gracefully" on every run, including these — a real pre-existing
leak, not a flake (see the follow-up).

Red before green: the four backend tests and three mobile tests above were run
against the unfixed tree and failed for the expected reason (a duplicate insert
was accepted, `POST .../run` returned a second run id, `data.user.email` was
present, and no `page=2` request was made).

## Follow-ups still open

- **`SourcesRun` dispatch failure leaves an orphan that a manual retry cannot
  clear** — a `queue.Dispatch` error still leaves a pending row, and the adopt
  branch returns `202` **without dispatching**. So the admin's "run now" reports
  success while nothing is queued; only the hourly `DispatchScrapers` job
  reclaims the orphan (via `scraper.adoptRun`) on the source's next due run. The
  right fix is to roll back the pending row when dispatch fails, but that branch
  is not testable with the current `queuetest` fake, which has no failure
  injection. `handlers/admin/scrape_runs.go`.
- **The adopt branch can answer `404`** — if a worker adopts and flips the
  pending run to `running` between the failed insert and the follow-up `First`,
  `First` returns `*db.NotFoundError` and `web.Fail` maps it to 404
  (`db/db.go:915`). The source exists, so 404 is semantically wrong; the window
  is microseconds and closing it needs a testable seam. `handlers/admin/scrape_runs.go`.
- **`scraper.adoptRun` does not handle the new unique violation** — it handles
  `db.IsNotFound` but returns a `Create` error unchanged, so two concurrent jobs
  that both find no pending run leave one job failed (the other still scrapes).
  The handler adopts on the same violation; the two now differ. Not reachable
  through the HTTP path, which dispatches at most one job per source.
  `scraper/scraper.go:105`.
- **Atomic claim in `scraper.adoptRun`** — a scheduled job and a manual run can
  both read the same pending run before either sets `running`. Bounded: `upsert`
  keys on `external_id`, so a double run is wasteful, not corrupting.
- **`report.scholarship` is the full `models.Scholarship`** while
  `AdminReport.scholarship` is typed `ScholarshipSummary`, whose `source` is a
  required key; Go omits `source` when the relation is not eager-loaded. The
  screens only read `scholarship?.name`, so nothing breaks today. Pre-existing,
  untouched by the reporter projection. `handlers/admin/reports.go:55`,
  `apps/mobile/src/api/types.ts:447`.
- **Polling has no cap or backoff** (`useScrapeRuns` / `useScrapeRun`).
- **Pull-to-refresh spinner fires during a next-page fetch** — both new screens
  use `refreshing={isFetching && !isLoading}`, copied from
  `AdminScholarshipsScreen`. `isFetching` is true during `fetchNextPage` and
  `isLoading` is false once data exists, so the header spinner appears as a side
  effect of scrolling. Fix in all three admin lists together (use `isRefetching`,
  which v5 already excludes next/previous-page fetches) so they stay consistent.
- **A failed next-page fetch has no error/retry UI** — the error branch lives in
  `ListEmptyComponent`, which is not rendered once the first page has rows. Same
  gap in `AdminScholarshipsScreen`. Pre-existing pattern, not introduced here.
- **Jest prints "A worker process has failed to exit gracefully"** on exit. Not
  attributable to this slice; worth a `--detectOpenHandles` pass on its own.
- The remaining items in `phase-5-admin-ui.md` §8 (1, 2, 6–12, 14, 15).
