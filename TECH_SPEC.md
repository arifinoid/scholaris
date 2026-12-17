# TECH SPEC — Scholaris

Version 0.3 · 2026-12-13 · Stack: **Laravel for Go** (backend) + **Expo React Native** (Android/iOS/web) + **gluestack-ui** · **Bun** · ID/EN · self-hosted NixOS VPS

> Rev 0.3: backend framework is **Laravel for Go** (the official Laravel framework for Go), not raw Gin and not PHP. All docs are English. JS tooling is **Bun**.

## 1. Architecture Overview

```
┌──────────────┐   HTTPS    ┌──────────────────────────────┐
│ RN client    │ ─────────► │  apps/api — Laravel for Go   │
│ Android/iOS  │ ◄───────── │  HTTP server (REST /api/v1)  │
│ + Web        │            │  queue worker  (reminders)   │
└──────────────┘            │  scheduler    (cron jobs)    │
                            └──────────────┬───────────────┘
                                           ▼
              PostgreSQL · MinIO (files) · SMTP/push provider
```

One Laravel for Go application owns the domain. It provides, out of the box: routing, middleware, validation, ORM (models), migrations, queues, task scheduling, mail/notifications, file storage, and broadcasting.

**Processes** (same app, run as separate units):
- **HTTP server** — REST API (`go run .` / built binary).
- **Queue worker** — `laravel queue:work` on the **database** connection (free, no Redis).
- **Scheduler** — one cron entry running `laravel schedule:run` every minute; it dispatches scrape + reminder jobs.

There is no separate scraper service: scraping is a scheduled console command/job inside the app. This keeps one source of truth and one deployable.

## 2. Layout (monorepo, Bun workspaces)

```
scholaris/
├─ apps/
│  ├─ api/            # Laravel for Go app (Go module named "app")
│  └─ mobile/         # Expo RN + react-native-web (Bun tooling)
├─ packages/
│  └─ types/          # shared TypeScript types (API contracts)
├─ docs/              # PRD, TECH_SPEC, ROADMAP, ADR
├─ deploy/            # NixOS modules, systemd units, env samples
└─ CLAUDE.md
```

Root `package.json` with `"workspaces": ["apps/*", "packages/*"]`, managed by **Bun**.

## 3. Technology Choices

| Layer | Choice | Why |
|---|---|---|
| Backend | **Laravel for Go** (beta), Go 1.27+ | official Laravel framework; routing, ORM, migrations, queues, scheduler, mail, storage |
| DB | PostgreSQL | primary store + full-text search |
| Queue | Laravel queue, **database** driver | free, no Redis |
| Cache | Laravel cache, database/file driver | free; Redis later if needed |
| Files | Laravel file storage → **Cloudflare R2** (prod) / **MinIO** (staging) | S3-compatible, one code path; R2 free tier avoids egress fees, MinIO keeps self-hosted staging |
| Mail | Laravel mail: Resend / SES / **custom SMTP transport** | free tier or free self-hosted |
| Push | Expo Push (free tier) + web push (VAPID) | free, pragmatic |
| Auth | `auth.Session` + custom stateless token guard + Google social login | mobile-friendly |
| Mobile/web | Expo RN + `react-native-web` | 1 codebase → 3 platforms |
| UI | gluestack-ui | universal components |
| State | TanStack Query + Zustand | server vs client state |
| i18n | i18next + react-i18next | ID default, EN |
| JS runtime/pkg | **Bun** | replaces Node + pnpm for tooling |
| Deploy | NixOS VPS (flake): systemd + nginx/TLS | matches your setup |

## 4. Data Model (Laravel models)

```
Source
  id, name, url, country, scraper_key, health_status, last_scraped_at,
  scrape_interval_minutes, is_active

Scholarship
  id, slug, name, provider, country, level, funding,
  status (draft|open|closed|announced), deadline_at, announced_at,
  duration, language, eligibility_summary, benefits, url, source_id,
  external_id, created_by, verified_at, stale_flag, last_scraped_at,
  search_vector, timestamps

ScrapeRun
  id, source_id, status (pending|running|success|failed), started_at,
  finished_at, duration_ms, fetched_count, created_count, updated_count,
  skipped_count, error, timestamps

DocumentRequirement
  id, scholarship_id, name, is_required, description, sort_order

ApplicationStep
  id, scholarship_id, order, title, description, offset_days

TimelineEvent
  id, scholarship_id, event_date, label, description, source_id

User
  id, name, email, password, remember_token, google_id, locale, role (user|admin),
  reminders_enabled, reminder_offsets, timestamps

PersonalAccessToken
  id, user_id, token_hash, name, abilities, last_used_at, expires_at

UserApplication
  id, user_id, scholarship_id, status, current_step, notes, applied_at,
  timestamps, unique(user_id, scholarship_id)
  status: researching|documents|ready|submitted|interview|accepted|rejected|withdrawn

UserDocument
  id, user_application_id, document_id, status, file_path, note, updated_at
  status: missing|draft|ready|uploaded

Notification
  id, user_id, kind, title, body, read_at, created_at

Reminder
  id, user_application_id, trigger_at, channel, status, sent_at,
  dispatched_at, error, attempts

CorrectionReport
  id, user_id, scholarship_id, field, message, status, reviewed_by

PushToken
  id, user_id, token (text; an Expo device token, or a web PushSubscription
  serialised as JSON for platform=web), platform (ios|android|web), timestamps
  unique(user_id, token)
```

Migrations via `database/migrations`; seed via `database/seeders`; factories in `database/factories`.

## 5. API Design (REST, `/api/v1`)

Public:
- `GET /scholarships` — filters `country`, `level`, `status`, `q`, `sort=deadline`, pagination.
- `GET /scholarships/{slug}` — detail incl. documents, steps, timeline, source.
- `GET /meta/filters` — distinct countries/levels/providers.
- `GET /meta/push` — `{data: {enabled, public_key}}`; the VAPID public key the
  browser subscribes with, or `{enabled: false, public_key: ""}` when web push is
  off. Public, because the key is not a secret.
- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`.
- `GET /auth/google`, `GET /auth/google/callback`.

Authed (user, Bearer token):
- `GET /me`, `PATCH /me` (locale, reminder prefs).
- `GET/POST /me/applications`, `PATCH /me/applications/{id}`.
- `GET/PATCH /me/documents/{id}`, `POST /me/documents/{id}/upload`,
  `GET /me/documents/{id}/download`.
- `GET /me/notifications`, `POST /me/notifications/{id}/read`.
- `GET /me/push-tokens`, `POST /me/push-tokens` (idempotent per `(user, token)`),
  `DELETE /me/push-tokens`.
- `POST /scholarships/{id}/report`.

Admin (role `admin`, role-gated UI inside the same app):
- CRUD `/admin/scholarships`, `/admin/documents`, `/admin/steps`, `/admin/timeline`, `/admin/sources`.
- `POST /admin/scholarships/{id}/verify`, `PATCH /admin/scholarships/{id}/stale`.
- `GET /admin/scrape-runs`, `GET /admin/scrape-runs/{id}`, `POST /admin/sources/{id}/run`.
- `GET /admin/reports`, `GET /admin/reports/{id}`, `PATCH /admin/reports/{id}`. Every
  admin report payload projects the reporter as `{ id, name }`; an admin never receives
  the reporter's account fields (email, locale, Google id).

**Conventions:** lists `{ data, meta }`; errors `{ message, errors }`; UTC ISO-8601 datetimes; token guard returns `401 { message }`.

**One contract, two artifacts.** `apps/mobile/src/api/types.ts` is hand-maintained
from this section. A handler DTO change must update it in the same commit: the Go
feature tests pin the response shape (`AssertExactJSONStructure`), but nothing pins
the client types, so an otherwise green field rename still lands as a silently
broken screen.

## 6. Scraping Design

- **Per-source adapter** (`app/scraper/sources/<key>`): fetch → parse (HTML via `golang.org/x/net/html`) → sanity check → upsert. Adapters register in `sources.All` under their `scraper_key`.
- **Schedule:** `DispatchScrapers` runs hourly and dispatches one `ScrapeSource` queued job per active source whose `scrape_interval_minutes` has elapsed (default 1440, popular sources 60).
- **Normalize:** map to the `Scholarship` schema. A scraped row is created as `draft` — scraping never publishes. A change is detected by comparing the parsed values with the stored row, so no raw snapshot is kept.
- **Protected overwrite:** a row with `verified_at` set was curated by an admin; a scrape refreshes only `last_scraped_at` and never writes its content fields.
- **Health check:** each adapter validates its own items (at least one item, each with a name and a country). On failure the run is `failed`, `health_status = degraded`, and no writes happen. A fetch error or non-2xx sets `health_status = down`.
- **Stale detection:** after a successful run, any of the source's rows the run did not touch gets `stale_flag = true`; the run's `meta.stale_count` reports how many.
- **Admin override:** any scraped field stays editable through the admin API.
- **One pending run per source:** a partial unique index on
  `scrape_runs (source_id) where status = 'pending'` makes
  `POST /admin/sources/{id}/run` idempotent — a concurrent trigger adopts the run that
  is already waiting instead of queueing a second scrape for the same source.
- **Observability + alerting:** `scrape_runs` records status, start/finish, `duration_ms`, and fetched/created/updated/skipped counts; `GET /admin/scrape-runs` lists it. A `down` or `degraded` source inserts a `scraper` notification for every admin.

## 7. Reminder / Notification

- Offsets configurable per user: default H-30, H-7, H-1 (plus "at deadline").
- A scheduled job generates `reminder` rows ahead of time; the queue worker sends them and marks `sent`. Idempotent by `(application, trigger_at, channel)`.
- Generation runs **every minute**, matching dispatch. A row is created only for
  a trigger still in the future, so a slower cadence silently drops reminders:
  on a daily schedule, a user who saved a scholarship an hour before its
  deadline (after that day's run) got nothing. `commands/schedule_test.go` pins
  both expressions.
- **Channels:** email (Laravel mailables, queued), push (Expo Push → FCM/APNs for
  `ios`/`android`; web push VAPID for `web`), in-app (`Notification` table).
- A push reminder row is generated only for a user who has a `PushToken`, and
  only while a push channel is enabled (`EXPO_PUSH_ENABLED` or web push); the
  push channel falls back to an in-app notification, so generating both would
  post the same notification twice. Tokens Expo rejects
  (`DeviceNotRegistered`) are deleted.
- **Push delivery is routed by platform.** `ios`/`android` tokens go to Expo;
  `web` tokens — a browser `PushSubscription` stored verbatim as JSON — go to
  web push. The split is a correctness requirement, not an optimisation: Expo
  rejects a web subscription and the Expo path deletes rejected tokens, so
  sending every token to Expo would destroy every web subscription on the first
  reminder. A web subscription the push service reports as gone (`404`/`410`)
  is deleted the same way.
- **Web push config:** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (base64url, from
  `webpush.GenerateVAPIDKeys()`) and `VAPID_SUBJECT` (a `mailto:` or `https:`
  contact). `WEB_PUSH_ENABLED` defaults to true, and the channel is enabled only
  when it is true **and** both keys are present; a half-configured setup disables
  the channel and logs instead of failing reminders.
- **Generation reconciles, it does not only insert.** Each run drops pending,
  undispatched rows whose `trigger_at` is no longer one of the user's offsets
  from the scholarship's current deadline, so a corrected deadline or a changed
  preference does not leave reminders firing at the old times. Rows already
  dispatched are never retracted.
- **Dispatch re-checks the user's choices** rather than trusting generation: a
  reminder is only queued while `users.reminders_enabled` is true and the
  application is not `withdrawn`. A row created before the user opted out or
  withdrew would otherwise still be delivered.
- **A reminder reaches the user once.** `DispatchReminders` claims a row with
  `dispatched_at` and rolls the claim back if queueing fails, which can queue
  the same reminder twice; `SendReminder` therefore returns early when the row
  is already `sent`, so the duplicate delivers nothing. The residual window is
  two copies running concurrently, both reading `pending`.
- Retry with backoff + `error`/`attempts`; dead-letter after 3 tries. The job
  must declare that budget: `SendReminder.JobOptions()` returns
  `queue.Options{Tries: 3}`. The worker abandons a job once its reserved attempt
  count exceeds `Options.Tries`, and the zero value is 1, so a job that releases
  itself without declaring `Tries` loses every retry after the first failure.
  `jobs/send_reminder_test.go` pins it.

## 8. Auth & Security

- `auth.Session` middleware for any server-rendered pages; passwords hashed; remember-me supported.
- **RN clients use a stateless Bearer token guard** we implement: `personal_access_tokens` table + middleware that resolves the user from the token. Tokens revocable per user.
- Login, registration, and `GET /me` return the **same** user resource
  (`id, name, email, locale, role, reminders_enabled, reminder_offsets`) — the
  account bookkeeping (`email_verified_at`, `google_id`, timestamps) stays out of
  every client payload.
- Scholarship detail nests `documents`, `steps`, and `timeline`, each carrying
  its `scholarship_id`, and exposes `source_id` on the scholarship itself.
- Google login via Laravel's social login support.
- Roles stored on `User`; admin actions guarded by an ability/authorization check.
- Rate limiting, counted per client: auth **20/min per IP**, failed logins
  **5/min per email+IP** (counted on failure only), `/me` writes **120/min per
  user**, uploads **30/min per user** on top, `/admin/*` **120/min per user**, and
  scholarship reports **30/min per user**. Public reads stay open.
- **Trusted proxies:** nginx connects from loopback, so `APP_TRUSTED_PROXIES`
  defaults to `127.0.0.1,::1` and `X-Forwarded-For` is honoured only from those
  peers. Without this every visitor collapses to `127.0.0.1` and shares one
  rate-limit bucket.
- CORS is an allowlist from `APP_CORS_ORIGINS` (default: the Expo web dev
  origins). A deployed instance is same-origin, so it needs no cross-origin
  access.
- Bearer tokens are stored only as SHA-256 hashes. They do not expire yet; that
  needs a client-side 401 session reset and is tracked as a follow-up.
- Uploads: **max 10 MB**, mime `pdf|png|jpg|jpeg`; private bucket, random object keys; optional AV hook.
- Downloads stream through `GET /me/documents/{id}/download`, so every request is ownership-checked; documents are never served from a public URL.
- Secrets via env / NixOS secrets; never committed.

## 9. i18n

- Locale `id` (default) + `en`; no hardcoded UI copy.
- API stores/returns enum values + slugs; client maps to localized labels.
- Dates/numbers via `Intl` per locale.

## 10. Deployment (NixOS VPS)

- `deploy/`: flake/module with systemd units for the HTTP server, queue worker, and scheduler timer; nginx (TLS via ACME); Postgres; MinIO.
- Build the Go binary; run migrations + seed on deploy.
- Backups: daily Postgres dump + MinIO bucket; tested restore.
- Secrets in NixOS secrets (e.g. sops-nix), not in git.

## 11. Testing Strategy

- **Go:** feature tests through the HTTP stack (`tests.New(t)`, `client.Get(...).AssertOK()`, JSON assertions), database seeding/refresh, queue fakes, time travel.
- **Scraper:** table-driven parser tests with real-HTML fixtures.
- **Mobile:** Jest component tests; E2E smoke (Maestro) on browse → save → tracker.
- **Contract:** shared TS types checked against the Go API.

## 12. CI/CD

- Lint: `golangci-lint`; ESLint + Prettier (via Bun).
- Tests on PR; web/mobile build on demand; staging on merge to `main`, production on tag.
- Branch model: trunk-based, feature branches + PR (user merges).

## 13. Resolved Decisions (open tech questions → MVP choice)

| Question | Choice | Reason |
|---|---|---|
| Backend framework | **Laravel for Go** | official Laravel framework; full-stack out of the box |
| Search | **Postgres `tsvector`** | free, enough for MVP, zero extra ops |
| File storage | **Cloudflare R2** (prod) + MinIO (staging) | S3-compatible; R2 free tier avoids egress fees, MinIO keeps self-hosted staging |
| Queue | **Database driver** | free, no Redis |
| Push mobile | **Expo Push (free tier)** | free, fast, no self-hosted push server |
| Push web | **Web push VAPID** | free, self-hosted |
| Admin panel | **Role-gated screens in the same app (web)** | free, 1 codebase, no separate SPA |
| Email | **Resend/SES free tier or custom SMTP transport** | free, swappable |
| JS tooling | **Bun** | replaces Node + pnpm |

## 14. Framework-Beta Risk

Laravel for Go is **beta** (pre-1.0); APIs and configuration may break between releases, and it requires **Go 1.27+**. Mitigations: pin the framework version, follow the upgrade guide, keep framework coupling at the edges (handlers/services), and cover domain logic with tests that do not depend on framework internals.

## 15. Open Technical Questions

- Whether to keep the default Inertia/React web scaffold or go all-in on `react-native-web` (current choice: RN web).
- Expo push vs a self-hosted push relay at scale.
- Full-text search: Postgres `tsvector` (chosen) vs Meilisearch later.
- Bun as the runtime for Expo tooling vs Node as a fallback if an Expo SDK feature requires it.
