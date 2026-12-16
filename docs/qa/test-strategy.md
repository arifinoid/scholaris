# QA Test Strategy — Scholaris

Version 0.1 · 2026-12-13 · Owner: QA Engineer

## 1. Scope and principles

- Test the behavior users see, not framework internals. API tests go through the HTTP stack.
- Deterministic: no public network in unit/feature/component tests. Use fixtures, fakes, and a pinned clock.
- Every suite runs in CI on every PR and must finish in minutes.
- English only for test names and assertions.
- Edge cases are mandatory: empty states, validation errors, 401/403, timezone and deadline boundaries, duplicate reminders, unauthorized access.
- Framework-beta risk (TECH_SPEC §14): keep framework coupling at handlers/services; test domain logic independently of framework internals.

## 2. Test levels and tools

| Level | What it covers | Tooling | Location | Command |
|---|---|---|---|---|
| **Unit** | Domain logic: status transitions, deadline/offset math, stale detection, normalize/diff, i18n label mapping, validation rules | Go `testing`, table-driven; mobile Jest for pure functions | `apps/api/**/*_test.go`, `apps/mobile/src/**/*.test.ts` | `go test ./...`, `bun run test` |
| **Feature / API** | Routing, middleware, auth guard, validation, response envelope (`{data,meta}` / `{message,errors}`), status codes, pagination, filters, queue/reminder idempotency | `tests.New(t)` + `client.Get(...).AssertOK()`, JSON assertions, DB refresh/transactions, queue fakes, clock control | `apps/api/tests/Feature`, `apps/api/tests/Unit` | `go test ./... -count=1` |
| **Component (mobile)** | Screen/component rendering, accessibility, ID/EN labels, empty/error/loading states, interaction | Jest + React Native Testing Library; mocks for TanStack Query and navigation | `apps/mobile/__tests__`, co-located `*.test.tsx` | `bun run test` |
| **E2E smoke** | Critical user flows on a device/emulator | *Not set up yet* — neither `apps/mobile/e2e/` nor a Maestro config exists; until they do, the release checklist's staging smoke is manual | — | — |

**Scraper parser tests** are a unit-level specialization: table-driven tests with committed real-HTML fixtures under `apps/api/tests/fixtures/scraper/<source>/`. Each fixture asserts the normalized struct, extracted deadline and its timezone, and documents/steps. The HTTP fetch is faked; tests never call live sites.

**API contract tests** is the one level that does not exist yet: `packages/types` has not
been scaffolded, so nothing compares the Go responses with the TypeScript types. Feature
tests currently assert the JSON envelope directly, and `apps/mobile/src/api/types.ts` is
hand-maintained — which is exactly how a field rename would silently break a screen. The
check belongs with the feature/API level once the package exists.

## 3. Coverage goals

| Area | Target |
|---|---|
| Domain/services (status, deadlines, reminders, normalize) | ≥ 80% lines |
| HTTP handlers / feature tests | ≥ 70% lines; every endpoint has at least one happy path and one error path |
| Scraper parsers | 100% of normalized fields, every fixture, plus the degraded/missing-field path |
| Critical flows (auth, save, tracker, reminder idempotency) | 100% of the scenarios listed in `docs/qa/qa-gate.md` |
| Mobile screens/components | ≥ 70% of changed screens; 100% of empty/error/loading states |
| Contract types | 100% of `/api/v1` responses mapped (Phase 1+) |

Coverage is a signal, not the gate. New code must ship with tests for its edge cases. Phase 0 gate is "the right tests exist and are green"; enforce numeric thresholds with `go test -cover` and Jest `coverageThreshold` once the baselines exist and the apps are scaffolded.

## 4. Test data and seed strategy

- **Factories** in `database/factories`: User, Scholarship, Application, Document, Reminder. Never hand-build entities across tests.
- **Seed catalog**: `data/scholarships.seed.json` (20–30 entries). Every record resolves to a `Source` and carries `created_at`/`updated_at`. Status stays `draft` until verified against the official source. The seeder upserts by `slug` so it is idempotent.
- **Fixtures**: small, attributed, real-HTML snapshots per source, committed under `tests/fixtures/scraper/`. No live fetches in tests.
- **Isolation**: refresh or transaction-wrap the test database per test; use queue and mail fakes; pin the clock for deadline/reminder tests; use a storage fake so MinIO is not required in CI.
- **Boundary data**: deadline exactly now, now ± 1 minute, UTC/DST boundaries, H-30/H-7/H-1 offsets, and duplicate `(application, trigger_at, channel)` reminders.
- **No production data, no credentials**. CI supplies test-only values. Note that
  `apps/api/.env.example` currently lags the variables the app actually reads
  (`EXPO_PUSH_URL`, `EXPO_PUSH_ENABLED`, `APP_TRUSTED_PROXIES`, `APP_CORS_ORIGINS`); the
  authoritative list is `deploy/README.md`. Tracked as a follow-up.

## 5. Environments

- **Local**: Go 1.27, Bun 1.2, PostgreSQL, MinIO optional (faked in tests).
- **CI**: ephemeral PostgreSQL service, no external services, no secrets.
- **Staging**: NixOS deploy; migrations + seed run on deploy.

## 6. CI gate

`.github/workflows/ci.yml` runs on every PR: backend build/vet/test and mobile install/lint/test. Jobs self-skip while `apps/api` or `apps/mobile` are not scaffolded. The Phase 0 PR definition of done is in `docs/qa/qa-gate.md`.

## 7. Release checklist (all phases; aligns with ROADMAP Definition of Done)

- [ ] Lint + tests green on the PR and on `main`.
- [ ] Migrations run on staging and roll forward cleanly from the previous release.
- [ ] Seed/imports carry a `Source` + timestamps; `stale_flag`/`health_status` exposed where relevant.
- [ ] ID/EN consistent: no hardcoded copy; both locales render for every string in scope.
- [ ] Docs/ADR updated; PR template checklist completed.
- [ ] No secrets in git; `.env.example` up to date.
- [ ] Staging smoke: critical flow works (browse → save → tracker).
- [ ] Rollback plan and backup verified (Postgres dump, MinIO).

## 8. Flaky test triage

- A flaky test is a defect, not noise. Quarantine only with a linked issue and a fix owner.
- Report repro steps and logs. Re-run 5× and check time zones, shared state, queue ordering, and random data.
- QA owns the verdict and the flaky-test list.
