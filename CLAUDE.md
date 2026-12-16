# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**Scholaris** — a centralized app for fully-funded overseas scholarships: discover scholarships, see how to apply and which documents are required, track personal applications, and get deadline alerts. Bilingual ID/EN.

- Monorepo managed with **Bun** (not Node/pnpm): `apps/api` (**Laravel for Go** backend), `apps/mobile` (Expo React Native + react-native-web), `packages/*` (shared TS types), `deploy/*` (NixOS VPS).
- Backend is **Laravel for Go** (the official Laravel framework for Go), not PHP and not raw Gin. Go 1.27+ required; the framework is beta.
- Self-hosted on a NixOS VPS. PostgreSQL + MinIO. Queue uses the database driver (no Redis). Reminders via email + push (Expo Push / web push).
- Read `PRD.md`, `TECH_SPEC.md`, `ROADMAP.md` before product/architecture changes.

## Commands

### Backend — `apps/api` (Laravel for Go)
```bash
laravel new --go            # scaffold a new app (one-time)
go run .                    # run the HTTP server (main.go boots the app)
laravel queue:work          # queue worker (reminders, mail, scrape jobs)
laravel schedule:run        # run the scheduler (cron runs this every minute)
laravel schedule:list       # list scheduled tasks
laravel schema:dump         # squash migrations into a schema dump
go test ./...               # run Go tests
golangci-lint run           # lint
```
Feature tests use `tests.New(t)` + `client.Get(...).AssertOK()`; see `TECH_SPEC.md` §11.

### Mobile — `apps/mobile` (Expo RN)
```bash
bun install
bun run expo start          # dev (Android / iOS / web)
bun run test                # Jest
bun run lint                # ESLint + Prettier
bun run build:web           # react-native-web build
```

### Monorepo (Bun workspaces)
```bash
bun install
bun run --filter '*' test
bun run --filter '*' lint
bun run build
```

## Architecture

- **apps/api** is a single Laravel for Go application: HTTP server + queue worker + scheduler, one source of truth. Exposes `/api/v1`.
- Scraping is a scheduled console command/job inside the app, not a separate service.
- **apps/mobile** = Expo RN + `react-native-web`; gluestack-ui components; TanStack Query + Zustand; i18next (`id` default, `en`).
- Auth: `auth.Session` for server pages + a custom stateless Bearer token guard for RN clients; Google social login.
- Reminders use a **database queue**: scheduled job generates `reminder` rows; worker sends and marks them.
- Data model and endpoints: `TECH_SPEC.md` §4–§6. Enums use English values (`fully`, `submitted`, `ready`, `open`, ...).
- Admin is a **role-gated UI inside the same app** (no separate admin SPA).

## Conventions

- **All code MUST be in English**: comments, API/CLI messages, UI copy, test titles.
- Never commit secrets. Use env vars / NixOS secrets.
- API responses: lists `{ data, meta }`; errors `{ message, errors }`; datetimes UTC ISO-8601.
- Every scholarship must carry a `Source` + timestamps; scraped data exposes `stale_flag` and source `health_status`.
- Write tests: Go feature tests through the HTTP stack, table-driven scraper parser tests with real-HTML fixtures, Jest component tests.

## Deployment

- NixOS VPS; definitions in `deploy/` (systemd units for server/queue worker/scheduler + nginx/TLS + Postgres + MinIO).
- Migrations + seed run on deploy.
- Branch model: trunk-based on `main`, feature branches + PR. The user merges PRs; agents push branches and open PRs.

## Workflow Notes

- **Work in the delivery loop** (ADR 0005): plan → test → implement → review → verify → remember → improve. A step is not done until its evidence exists; `docs/qa/qa-gate.md` is the checklist.
- **Verification is the lead's job.** An agent report is a claim, not evidence — re-run the gates (`gofmt`/`build`/`vet`/`test`/`lint`/`build:web`) and paste the output.
- **Review by perspective**, not once: correctness/domain, security, accessibility, API design.
- Keep PRD/TECH_SPEC/ROADMAP in sync when scope or architecture changes; add an ADR in `docs/adr/` for significant decisions.
- Verify before reporting: include concrete numbers/endpoints/test output rather than prose.
- Declare follow-ups in the PR body; never defer silently.
