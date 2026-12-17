# Phase 5 — Admin UI: build contract

Version 0.1 · 2026-12-17 · Status: plan (ADR 0005 step 1)
Parent: `ROADMAP.md` §"Phase 5 — Admin UI". Exit criterion (unchanged): *an admin
can run a scrape, review its log, and moderate reports without touching the API
by hand.*

## 1. Scope

**In**

- Role-gated admin screens inside the existing Expo app (no separate admin SPA,
  no new app target).
- Scholarships: list + filter, create, edit, verify, stale flag, delete.
- Scholarships: nested editors for `documents`, `steps`, `timeline`.
- Sources: list, create, edit, delete, "run now".
- Scrape runs: filterable log + run detail with counts, error, stale count.
- Correction reports: filterable moderation queue + approve/reject.
- One backend addition the mobile surface needs: `GET /admin/scrape-runs/{id}`.

**Out (declared, not silent)**

- Web push (VAPID) — Phase 4 follow-up.
- Native date/time picker — no new dependency; datetimes are ISO-8601 text
  fields with format hints and client-side validation. Follow-up: add
  `@react-native-community/datetimepicker`.
- Bulk actions, csv export, charts/analytics — Phase 6.
- Server-side "apply this report" (writing the corrected value) — moderation
  only marks state; the admin edits the scholarship directly. Follow-up owned by
  Phase 5 retros.

## 2. Architecture

```
apps/mobile/src/
  api/admin.ts                 typed client for /api/v1/admin/*
  api/types.ts                 + AdminSource, ScrapeRun, AdminReport, *Input
  navigation/types.ts          + Admin* routes in RootStackParamList
  navigation/RootNavigator.tsx + Admin* stack screens
  navigation/useHeaderTitle.ts useNavigation.setOptions({ title }) (localized)
  components/AdminGate.tsx     role gate (signed out / not admin / children)
  components/AdminListRow.tsx  shared row: title, subtitle, badge, chevron
  components/AdminField.tsx    labeled form field wrapper (label + control + error)
  screens/admin/
    AdminHomeScreen.tsx
    AdminScholarshipsScreen.tsx
    AdminScholarshipEditScreen.tsx
    AdminDocumentsSection.tsx
    AdminStepsSection.tsx
    AdminTimelineSection.tsx
    AdminSourcesScreen.tsx
    AdminSourceEditScreen.tsx
    AdminScrapeRunsScreen.tsx
    AdminScrapeRunDetailScreen.tsx
    AdminReportsScreen.tsx
    AdminReportDetailScreen.tsx
  screens/ProfileScreen.tsx    + "Admin console" entry when role === 'admin'
```

Backend: one handler `ScrapeRunsShow` in `handlers/admin/scrape_runs.go` +
route + feature test.

### 2.1 Role gating

Two layers, deliberately:

1. **Server** already gates every `/admin/**` route with
   `auth.Via(BearerToken)` + `middleware.RequireAdmin` + `throttle(120)`.
2. **Client** `AdminGate` renders one of three states: signed-out prompt,
   "not an admin" notice, or the screen. The gate is a rendering convenience
   only — it is never the security boundary.

Entry point: a card on `ProfileScreen`, rendered only when
`useAuthStore(s => s.user?.role) === 'admin'`, navigating to `Admin`.

### 2.2 Navigation

Admin screens live in the existing root native stack with `headerShown: true`,
so iOS swipe-back and the hardware/gesture back button work and each screen
carries a localized title set through `useHeaderTitle`. They are **not** tabs:
admin is a task area, not a fifth destination.

Deep links (`linking`): `Admin: 'admin'`, `AdminScholarships: 'admin/scholarships'`,
`AdminScholarshipEdit: 'admin/scholarships/:id'`, `AdminSources: 'admin/sources'`,
`AdminSourceEdit: 'admin/sources/:id'`, `AdminScrapeRuns: 'admin/scrape-runs'`,
`AdminScrapeRunDetail: 'admin/scrape-runs/:id'`, `AdminReports: 'admin/reports'`,
`AdminReportDetail: 'admin/reports/:id'`. Every one of them renders `AdminGate`
first, so a shared link degrades to a notice instead of a raw 403.

## 3. API contract

All paths under `/api/v1`. Envelope: lists `{ data, meta }`, single resources
`{ data }`, errors `{ message, errors }`, `204` for deletes.

| Screen | Calls |
|---|---|
| Scholarships list | `GET /admin/scholarships` (`country,level,status,q,sort,page,per_page`) |
| Scholarship edit | `GET /admin/scholarships/{id}` (embeds `documents`,`steps`,`timeline`,`source`) |
| Create / update | `POST /admin/scholarships`, `PUT /admin/scholarships/{id}` |
| Verify / stale | `POST /admin/scholarships/{id}/verify`, `PATCH /admin/scholarships/{id}/stale` `{stale_flag: bool}` |
| Delete | `DELETE /admin/scholarships/{id}` |
| Documents | `POST`/`PUT`/`DELETE `/admin/scholarships/{id}/documents`, `/admin/documents/{id}` |
| Steps | `POST`/`PUT`/`DELETE `/admin/scholarships/{id}/steps`, `/admin/steps/{id}` |
| Timeline | `POST`/`PUT`/`DELETE `/admin/scholarships/{id}/timeline`, `/admin/timeline/{id}` |
| Sources | `GET/POST /admin/sources`, `PUT/DELETE /admin/sources/{id}` |
| Run scrape | `POST /admin/sources/{id}/run` → `202 {data: run}` |
| Run log | `GET /admin/scrape-runs` (`source_id,status,page,per_page`) |
| Run detail | `GET /admin/scrape-runs/{id}` → `{data: run}` **(new)** |
| Reports | `GET /admin/reports` (`status,scholarship_id,page,per_page`), `PATCH /admin/reports/{id}` `{status: approved\|rejected}` |

### 3.1 New backend endpoint

`GET /admin/scrape-runs/{id}` reuses the existing `scrapeRunItem` projection and
`With("source")`. Without it the detail screen would have to find the run inside
a paginated list and would 404 for any run not on page 1.

Validation: `404` when the id is missing/unknown; `403` for a non-admin (from the
route middleware). Test-first: the failing test asserts the route resolves a run
and 404s an unknown id before the handler exists.

## 4. Screen inventory (states each must render)

Every list screen: loading, error + retry, empty, data. Every form: saving,
field-level 422 errors, top-level error, success. Every destructive action:
confirm.

1. **AdminHome** — four rows: Scholarships, Sources, Scrape runs, Reports.
   Pending-report count badge on Reports (from `GET /admin/reports?status=pending`).
2. **AdminScholarships** — search (debounced), status chips, FlatList, "Add" button.
   Row: name, provider, status badge, stale badge, deadline.
3. **AdminScholarshipEdit** — all `StoreScholarship` fields; `source_id` picker
   from `GET /admin/sources`; verify + stale + delete actions in a danger zone;
   the three nested sections.
4. **AdminSources** — rows with health badge + active state + "Run" + "Edit".
   "Add source" button.
5. **AdminSourceEdit** — name, url, country, scraper_key (with the known adapter
   keys offered as hints), health_status, is_active, scrape_interval_minutes.
6. **AdminScrapeRuns** — source + status filter chips; rows show source, status,
   started at, duration, fetched/created/updated/skipped. Auto-refresh every 10s
   while any visible run is `pending`/`running`.
7. **AdminScrapeRunDetail** — full counts, error text, `meta.stale_count`,
   source summary, "Run again".
8. **AdminReports** — status chips (pending default); rows show scholarship,
   reporter, field, message preview, created at.
9. **AdminReportDetail** — full message + current value of the flagged field,
   Approve / Reject (with confirm).

## 5. i18n

New top-level `admin` key set in **both** `en.json` and `id.json`
(`__tests__/i18n.test.ts` fails on any drift). Naming: `admin.title`,
`admin.nav.*`, `admin.scholarships.*`, `admin.sources.*`, `admin.runs.*`,
`admin.reports.*`, `admin.form.*`, `admin.errors.*`, `admin.confirm.*`.
Enum labels reuse existing `directory.status_*` / `directory.level_*` keys where
they already exist.

## 6. Test plan (ADR 0005 step 2 — before the implementation)

Backend (`apps/api`):
- `tests/feature/admin_scrape_run_test.go` — new: `GET /admin/scrape-runs/{id}`
  returns the projected run for an admin, `404` for an unknown id, `403` for a
  non-admin, `401` anonymous. Written red first.

Mobile (`apps/mobile/__tests__`):
- `admin-api.test.ts` — every `src/api/admin.ts` function hits the documented
  path/method/body, unwraps `{data}`, and normalizes 401/403/404/422.
- `admin-gate.test.tsx` — three gate states.
- `admin-home.test.tsx` — rows + pending badge + role gating.
- `admin-sources.test.tsx` — list, run action (202 → navigates to run detail),
  create/edit validation errors, delete confirm.
- `admin-scrape-runs.test.tsx` — filters sent, status badge mapping, detail
  renders counts and error.
- `admin-reports.test.tsx` — pending filter, approve/reject PATCH, 422 on an
  already-reviewed report.
- `admin-scholarships.test.tsx` — list + filter, create validation, edit save,
  verify, stale toggle, delete.
- `admin-nested.test.tsx` — documents/steps/timeline create, update, delete.
- `profile-admin-entry.test.tsx` — entry hidden for `role: 'user'`, shown for
  `role: 'admin'`.

Each screen test asserts loading/error/empty at least once across the suite
(`docs/qa/test-strategy.md` §3).

## 7. Docs

- `ROADMAP.md` Phase 5 → mark items shipped as they land.
- `TECH_SPEC.md` §5 (admin endpoints) → add `GET /admin/scrape-runs/{id}`.
- `docs/adr/` → ADR 0007 for the admin-in-app decision (why not a separate SPA,
  why not a fifth tab).
- `.env.example` — no new variables in this phase.

## 8. Follow-ups (carried into the PR body)

1. Native datetime picker (new dependency + permissions).
2. Server-side "apply report" action.
3. Admin pagination beyond the first page for reports/runs.
4. Worker-level reminder harness (open from Phase 4).
5. `apps/api/.env.example` missing 4 vars (blocked on an edit grant).
