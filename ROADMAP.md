# ROADMAP — Scholaris

Version 0.3 · 2026-12-16 · Phases, not dates. Each phase has exit criteria.

## Phase 0 — Foundation (1–2 weeks)
- Finalize PRD + tech spec + ADRs.
- Scaffold the monorepo: `laravel new --go` for `apps/api`, Bun workspaces for `apps/mobile`.
- Set up CI, lint, base configs.
- NixOS deploy skeleton: Postgres, MinIO, nginx/TLS, systemd units (server, queue worker, scheduler timer).
- Seed data: 20–30 scholarships from the 2026–2027 schedule (GKS, RGS, Stipendium Hungaricum, YTB, etc.).
- gluestack design system: theme, color, typography, core components.
- Auth flow (email + Google) in the API.

**Exit:** repo is cloneable, local dev runs, seed is visible through the API, staging deploy is green.

## Phase 1 — Directory & Detail (2–3 weeks)
- API: `GET /scholarships` (filters, pagination), `GET /scholarships/{slug}` (documents, steps, timeline, source).
- Mobile: app shell, navigator, directory screen, detail screen, i18n ID/EN.
- Guest browsing without login.
- Admin CRUD for scholarships, documents, steps, timeline.

**Exit:** users can browse and view full details on Android/iOS/web; an admin can add a scholarship in ≤15 minutes.

## Phase 2 — Tracker & Documents (2–3 weeks)
- API: `/me/applications`, `/me/documents`, uploads to MinIO.
- Mobile: tracker screen, status flow, document checklist, upload, progress.
- Validation, error states, empty states.

**Exit:** a user can save a scholarship, change status, mark documents, and upload files.

## Carry-over from Phase 2 — File service & downloads (shipped)
- `GET /me/documents/{id}/download` streams a stored document back through the
  handler, so ownership is checked on every download. This closed a real gap:
  files were stored and the path recorded, but nothing served them back.
- `apps/api/filestore` is the application's single storage seam
  (store / delete / download); handlers no longer call the storage package
  directly.
- `services.scholaris.storageProvider` picks the backend: **`minio`** (local,
  self-hosted staging) or **`r2`** (Cloudflare R2, production). Both are
  S3-compatible, so the upload and download code is identical.
- Upload limit unchanged: **10 MB**, mime `pdf|png|jpg|jpeg`.

## Phase 3 — Scraping & Reminders (3–4 weeks)
- Scraper: 3–5 priority sources, parsers + health check + upsert.
- Admin API: scrape run log, stale/verify actions. The admin **UI** is deferred to
  Phase 5, so every earlier phase ships API-first.
- Reminder engine: scheduled generation + queued email worker; H-30/H-7/H-1 rules.
- Mobile/web: reminder settings, in-app notification center.

**Exit:** scraped data lands and is verified; email reminders arrive on time (end-to-end test).

## Phase 4 — Push, Web & Polish (in progress)
- **Full-text search** — shipped in Phase 1: the `q` filter queries a Postgres
  `tsvector` generated column over name, provider, country and eligibility
  (`scholarships.search_vector`, GIN-indexed).
- **Bookmarks** — covered by the tracker's "save to tracker", which creates a
  `UserApplication`; no separate bookmark model.
- **Web build (`react-native-web`) + SEO + share links** — shipped: per-page
  `document.title`/OG tags, `/scholarships/:slug` deep links, native share action.
- **Correction reports + moderation API** — shipped: `POST /scholarships/{id}/report`
  and `/admin/reports`; the mobile report form follows in this phase.
- **Push notifications (Expo → FCM/APNs; web push VAPID)** — shipped end to end:
  `/me/push-tokens`, Expo delivery for `ios`/`android`, a push reminder channel
  generated only for users with a token, and mobile registration on login/app
  start (removed on logout) with notification-tap routing. Web push shipped as
  the carry-over slice: `push_tokens.token` widened to `text`, a browser
  subscription stored verbatim and routed away from Expo (ADR 0008), VAPID
  delivery, `GET /meta/push`, and the service worker + subscription client.
- Basic analytics, crash reporting (Sentry) — not started.
- **Rate limiting** on auth + write endpoints — shipped: 20/min auth per IP, 5/min
  failed logins per email+IP, 120/min writes per user, 30/min uploads, 30/min
  scholarship reports. Loopback is trusted as a reverse proxy so the limit is
  keyed on the real visitor IP rather than collapsing to `127.0.0.1`.
- **Accessibility pass** — shipped: inputs carry an accessible name linked to
  their visible label, touch targets reach 44pt, controls grow with the font
  scale, notices announce success/error, unread notifications are named, and
  tinted text meets AA contrast. Two findings were defects in `@gluestack-ui`
  defaults, worked around in our components.

**Exit:** push reaches Android/iOS/web; web links are shareable; reports enter the moderation queue.

## Phase 5 — Admin UI (last build phase)
- Role-gated admin screens inside the same app: scholarship/source CRUD, scrape run
  log, verify/stale actions, correction report moderation.
- Deferred deliberately so phases 1–4 stay API-first and the mobile app is never
  blocked on an admin surface.
- **Admin console** — shipped: `AdminGate` + 9 screens and 3 nested section
  editors in the root stack (home, scholarships list/edit, documents/steps/
  timeline, sources list/edit, scrape-run log + detail, reports queue + detail),
  deep-linked and reachable from a role-gated card on the profile screen. See
  `docs/product/phase-5-admin-ui.md` and ADR 0007.
- **Two read endpoints** — shipped: `GET /admin/scrape-runs/{id}` (new; the detail
  screen would otherwise 404 for any run past page 1) and `GET /admin/reports/{id}`
  (already present from Phase 4). `PATCH /admin/reports/{id}` now rejects a
  second review with 422 instead of silently rewriting the reviewer and timestamp.
- **Follow-up hardening** — shipped: partial unique indexes make "run now"
  idempotent (one pending run per source) and the duplicate-report 409 a database
  constraint rather than a racy handler check; the admin report payloads project a
  reporter summary instead of the whole account; the scrape-run and report lists
  paginate. See `docs/product/phase-5-followup-hardening.md`.

**Exit:** an admin can run a scrape, review its log, and moderate reports without
touching the API by hand.

## Phase 6 — Growth (ongoing)
- Telegram/WhatsApp reminder bot.
- Statistics dashboard.
- AI-assisted document completeness check.
- Expand sources; community.

## Definition of Done (all phases)
- Lint + tests green.
- Migrations run on staging.
- New data has a source + timestamps.
- UI is consistent in ID/EN.
- Docs (`docs/ADR`) updated.

## Rough Milestones
| Milestone | Criteria |
|---|---|
| M1 Internal alpha | Directory + detail + auth + admin CRUD API |
| M2 Private beta | Tracker + documents + email reminders |
| M3 Public launch | Scrape 10+ sources, push, web, 30+ scholarships |
| M4 Admin-ready | Admin UI: CRUD, scrape log, moderation |

Status 2026-12-24: M1–M4 met. M3's criteria are all satisfied — 10 adapters (each
verified live), 40 catalog rows, Expo + VAPID push, `react-native-web`. Evidence:
`docs/product/phase-m3-launch-readiness.md`.
