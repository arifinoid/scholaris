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

## Carry-over from Phase 2 — File service & downloads
- `GET /me/documents/{id}/download` (redirect or temporary URL) so an uploaded file
  can be opened again. This is a real functional gap: files are stored and the
  path is recorded, but nothing serves them back.
- Define the file service behind one interface. Production object storage moves to
  **Cloudflare R2** (free tier) or an equivalent S3-compatible provider; MinIO
  stays for self-hosted staging.
- Upload limit stays **10 MB**, mime `pdf|png|jpg|jpeg` (confirmed).

## Phase 3 — Scraping & Reminders (3–4 weeks)
- Scraper: 3–5 priority sources, parsers + health check + upsert.
- Admin API: scrape run log, stale/verify actions. The admin **UI** is deferred to
  Phase 5, so every earlier phase ships API-first.
- Reminder engine: scheduled generation + queued email worker; H-30/H-7/H-1 rules.
- Mobile/web: reminder settings, in-app notification center.

**Exit:** scraped data lands and is verified; email reminders arrive on time (end-to-end test).

## Phase 4 — Push, Web & Polish (2–3 weeks)
- Push notifications (Expo → FCM/APNs) + web push VAPID.
- Web build (`react-native-web`) + basic SEO + share links.
- Bookmarks/share, full-text search, correction reports + moderation.
- Basic analytics, crash reporting (Sentry).
- **Rate limiting** on auth + write endpoints — this is the second-to-last phase,
  right before the admin UI.

**Exit:** push reaches Android/iOS/web; web links are shareable; reports enter the moderation queue.

## Phase 5 — Admin UI (last build phase)
- Role-gated admin screens inside the same app: scholarship/source CRUD, scrape run
  log, verify/stale actions, correction report moderation.
- Deferred deliberately so phases 1–4 stay API-first and the mobile app is never
  blocked on an admin surface.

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
