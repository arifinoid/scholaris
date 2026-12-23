# Retrospective — the first ten days (2026-12-13 → 2026-12-23)

Version 0.2 · 2026-12-23 · Owner: lead
Scope: what shipped, what the delivery loop (ADR 0005) actually found, and what
is still open. Every number below is read from git, the docs or a gate run in
this repository — not from recollection.

## 1. The arc

| Measure | Value |
|---|---|
| Span | 2026-12-13 → 2026-12-23 |
| Commits / merge commits | 67 / 15 |
| Pull requests | 16 — all merged by the user, none by an agent |
| ADRs | 8 |
| Go tests | 147 passing in 28 packages (138 top-level test functions) |
| Mobile tests | 223 passing in 31 suites |
| Migrations | 22 |

Phases 0–5 all shipped, then M3-1 and M3-2:

- **Phase 0** — monorepo scaffold (Laravel for Go + Expo RN + NixOS deploy),
  NixOS postgres hardening, PM research.
- **Phase 1** — scholarship directory + detail, auth, admin CRUD API, mobile
  directory/detail UI.
- **Phase 2** — tracker, document checklist, uploads; carry-over delivered the
  file service, downloads and the R2 storage provider.
- **Phase 3a** — reminders and notifications; **3b** — the scraper pipeline and
  the admin run log.
- **Phase 4** — web SEO/share, rate limiting, correction reports, SPA fallback;
  then the Expo push backend; then VAPID web push routed by platform.
- **Phase 5** — the admin console; then a hardening slice.
- **M3-1** — verify the loop end to end (migrations, a real scrape, the web app
  in a real browser).
- **M3-2** — publish the catalog: 33 rows, 9 `open`, 4 `closed`, 20 `draft`.

## 2. What the loop proved

The process paid for itself — but mostly at the **verification** step, not at
review. Six defects that had already shipped were found afterwards:

| Defect | Found by | State |
|---|---|---|
| Reseeding left two `sources` rows per provider; the orphan was dispatched hourly, failed, and paged the admins | M3-1 real scrape | fixed |
| The hourly dispatcher queued sources with no adapter → 13 failures and 13 admin notifications every hour | M3-1 | fixed in M3-2 |
| `scholarshipDetails` overwrote `deadline_at`/`url` *after* the catalog seeder, silently reverting a published correction | M3-2 re-seed + read-back | fixed, plus a cross-file invariant test |
| `markStale` flagged the published catalog row of a source on every run — the catalog holds one verified row per provider while an adapter emits one row per degree level, so the run could never "touch" the row it could not see | real scrape of the Stipendium source | fixed: verified rows are exempt, plus a red-first test |
| Admin "run now" was claim-then-dispatch → two concurrent scrapes | Phase 5 | fixed (partial unique index) |
| `ReportsShow` serialized the full `User`, leaking reporter email | Phase 5 | fixed |
| A duplicate reminder dispatch delivered twice | Phase 4 | fixed |

The M3-2 case is the most instructive. **The suite was green while the behaviour
was wrong**, because `details_test.go` had been updated to assert the same stale
value as the seed data — tests and data had drifted together, so the tests
stopped being a check. Running `db:seed` and reading the row back is what caught
it, not the test suite.

## 3. The honest gaps

**M3 is still not met.** Its criteria are "scrape 10+ sources, push, web, 30+
scholarships". Push ✅, web ✅, scholarships ✅ (33 rows), **scrapers 4 of 10+**.
That is the entire remaining milestone gap.

**The follow-up queue is roughly twenty declared items and has been net-growing
since the Phase 5 hardening slice.** Nothing was deliberately closed between then
and M3-2. Inventory:

- `phase-5-admin-ui.md` §8 — 8 open (native datetime picker; server-side "apply
  this report"; dead `CorrectionReport.Reviewer`; timeline `source_id` not
  editable; polling with no cap/backoff; Sentry; worker-level reminder harness;
  `apps/api/.env.example` missing 4 vars).
- `phase-5-followup-hardening.md` — 3 open, all stalled on the same blocker:
  `queuetest` has no failure injection, so the dispatch-failure branch cannot be
  tested.
- `phase-4-web-push.md` — 6 open (`rule.Max(2000)` counts characters not bytes;
  `push.Send` aborts the batch on the first error; `deploy/.env.example` lacks
  `VAPID_SUBJECT`; the sops secret is missing; the web-push UI test is weak; a
  flaky rate-limit test).
- M3-1 — F3 open: the documented production API URL contradicts the single-origin
  deploy (ADR 0006).
- M3-2 — 8 catalog rows have no official URL; `verified_at` is a point-in-time
  claim; `announced` is unused.

**The dead adapter is fixed.** The Stipendium Hungaricum provider moved to a
DreamApply portal; `BaseURL()` was rewritten from the 404 `/apply/` path to
`https://apply.stipendiumhungaricum.hu/`, the deadline is now read from the
portal's news cards (the call documents are PDFs), and each degree level becomes
its own item. Verified against the live portal as `ScholarisBot`: 3 items,
deadline `2027-02-01`, source `healthy`. Reviewing the diff then found four news
cards with "deadline" in the title — three are medical-certificate reminders —
and the parser had been taking the first, correct only by feed order; it now
prefers a title naming the application. Declared follow-up: the deadline is
currently parsed from prose, so reading the call PDFs would make it structural
— it needs a PDF dependency and stays out of this increment.

**One item is launch-relevant and it is not a feature:**

- **F3** — `apps/mobile/.env.example` points the web build at
  `api.scholaris.example.com`, but `deploy/nixos/scholaris.nix` serves the web
  export and `/api/` on one host. Following the documented example breaks either
  DNS or CORS.

**The browser half of web push has never run in a real browser.** Headless
Chromium has no FCM push service, so a real subscription cannot be created here.
It is covered by unit tests, not by the thing itself.

## 4. What to change

1. **Make "re-seed and read back through the API" a gate step**, not an
   afterthought. It is what found the M3-2 defect. `docs/qa/qa-gate.md` §3 says
   the seed must be visible through `GET /api/v1/scholarships`, but not that the
   values must equal the seed files.
2. **One source of truth per column.** Two seed files both write `deadline_at`
   and `url`. A test is a patch; a single owner is the fix.
3. **Invest in the `queuetest` failure seam.** Three open items are blocked on
   it, and the same gap will keep deferring work.
4. **Close the queue deliberately** before M3-3 adds to it — even when "close"
   means promoting an item to a tracked issue with an owner.
5. **Sync the docs that went stale:** `qa-gate.md` §3 still says "20–30
   scholarships" (the catalog is at 33), and `ROADMAP.md` shows no partial state
   for M3.

## 5. Next increment

**M3-3 — grow the scrapers from 4 toward 10+**, sequenced as:

1. ~~Fix the dead Stipendium Hungaricum adapter first.~~ Done 2026-12-23 (v0.2),
   with the pattern the next adapters need: fetch the portal as `ScholarisBot`,
   parse the stable markup, fail loudly when the deadline is unreadable, and
   prove it against the live site — not only against a fixture.
2. Add adapters against official sources, each with table-driven parser tests
   over real fixtures, matching `apps/api/scraper/sources/*_test.go`.
3. Close F3 before any launch conversation.
