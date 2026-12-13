# QA Gate — Phase 0 PR Definition of Done

Version 0.1 · 2026-12-13 · Owner: QA Engineer

A Phase 0 PR may merge only when every applicable item below is true and the evidence is in the PR. This is the QA view of the ROADMAP Definition of Done, scoped to Phase 0 (Foundation).

## 1. Build and tests

- [ ] `go build ./...` clean on Go 1.27.
- [ ] `go test ./... -count=1` green; `go vet ./...` clean.
- [ ] Mobile (when scaffolded): `bun install`, `bun run lint:mobile`, `bun run test:mobile` green.
- [ ] CI on the PR is green (`.github/workflows/ci.yml`). Dormant jobs are allowed only if the corresponding app is not scaffolded, and the PR says so.

## 2. Migrations

- [ ] Migrations run locally and on staging from the previous schema.
- [ ] No destructive statement without a backfill; rollback/down tested on a copy.

## 3. Data

- [ ] Seed 20–30 scholarships from `data/scholarships.seed.json`.
- [ ] Every record has a `Source` and timestamps.
- [ ] Seed is visible through `GET /api/v1/scholarships` on staging.
- [ ] `draft` records are not presented as verified; `stale_flag`/`health_status` present where relevant.

## 4. i18n

- [ ] No hardcoded UI copy; every string in scope resolves in both ID and EN.
- [ ] Locale toggle works for the strings that exist (Phase 0: design system and scaffolded screens).

## 5. Security

- [ ] No secrets committed; `.env.example` documents any new variables.
- [ ] Auth endpoints rate-limited; token guard returns `401 { message }` for missing/invalid tokens.

## 6. Docs

- [ ] `docs/adr/` updated for decisions; PR template checklist complete.

## 7. Phase 0 exit criteria (ROADMAP)

- [ ] Repo is cloneable and local dev runs (`go run .`, `bun run expo start`).
- [ ] Staging deploy is green; seed is visible through the API.
- [ ] Phase 0 scope (auth email + Google in the API, monorepo scaffold, CI, deploy skeleton, design system) is demonstrable.

## Evidence to paste in the PR

- Commands and counts, e.g. `go test ./...` → `ok` per package; Jest → `Tests: N passed`.
- CI run link.
- Seed/API response screenshot or JSON excerpt from staging.

## Exceptions

If an app is not scaffolded yet, its CI job self-skips. The PR must state which Phase 0 item is deferred and where the follow-up lives. No silent deferrals.
