# QA Gate — Definition of Done

Version 0.2 · 2026-12-16 · Owner: QA Engineer

A PR may merge only when every applicable item below is true **and the evidence
is in the PR**. This is the QA view of the ROADMAP Definition of Done, and it
applies to every phase. The working process that produces it is ADR 0005 (the
delivery loop): plan → test → implement → review → verify → remember → improve.

## 1. Build and tests

- [ ] `go build ./...` clean on Go 1.27; `go vet ./...` clean; `gofmt -l .` empty.
- [ ] `go test ./... -count=1` green; `golangci-lint run` clean.
- [ ] Mobile: `bun run typecheck:mobile`, `lint:mobile`, `test:mobile` green.
- [ ] `bun run build:web` exports when the change touches the web surface.
- [ ] Every endpoint has a happy path and an error path; every screen has its
      empty/error/loading states (`docs/qa/test-strategy.md` §3).
- [ ] CI on the PR is green.

## 2. Migrations

- [ ] Migrations run locally and on staging from the previous schema.
- [ ] No destructive statement without a backfill; rollback/down tested on a copy.
- [ ] New table/column is indexed where it is queried or unique-constrained
      where duplicates are impossible.

## 3. Data

- [ ] Seed the catalog from `data/scholarships.seed.json` (33 rows) and read it
      back: the values returned by the API equal the seed file, not merely appear.
- [ ] Every record has a `Source` and timestamps.
- [ ] A curated row that shares its source with an adapter carries that adapter's
      `external_id`, so a scrape refreshes it instead of writing a rival row.
- [ ] Seed is visible through `GET /api/v1/scholarships` on staging.
- [ ] `draft` records are not presented as verified; `stale_flag`/`health_status`
      present where relevant.

## 4. i18n

- [ ] No hardcoded UI copy; every string in scope resolves in both ID and EN.
- [ ] Locale toggle works; i18n parity test green.

## 5. Security

- [ ] No secrets committed; `.env.example` documents any new variables.
- [ ] Auth endpoints rate-limited; token guard returns `401 { message }` for
      missing/invalid tokens.
- [ ] Every `/me/**` and `/admin/**` route is scoped to the caller's own rows.
- [ ] Uploads validate mime and size, and the stored path cannot escape the
      owner's prefix.

## 6. Review perspectives

- [ ] **Correctness/domain** — the behaviour matches the ROADMAP exit criteria.
- [ ] **Security** — authZ, injection, SSRF, secret leakage (ADR 0005).
- [ ] **Accessibility** — labels, roles, contrast, touch targets on changed
      screens.
- [ ] **API design** — envelope `{data,meta}` / `{message,errors}`, status codes,
      and the shared TS types have not drifted.

## 7. Docs

- [ ] `docs/adr/` updated for decisions; PR template checklist complete.
- [ ] ROADMAP/TECH_SPEC updated when scope or architecture changed.
- [ ] The PR body carries a **Follow-ups** section; nothing is deferred silently.

## 8. Process evidence (ADR 0005)

- [ ] **Plan** — contract file or ROADMAP item referenced in the PR.
- [ ] **Test** — tests written before/with the implementation, and the PR says
      what fails without it.
- [ ] **Review** — findings triaged; no untriaged high-severity item.
- [ ] **Verify** — the lead re-ran the gates from a clean tree and pasted the
      output; an agent report is not accepted as evidence.
- [ ] **Remember** — decisions/errors/preferences stored in ICM before replying.
- [ ] **Improve** — each follow-up is committed or explicitly listed.

## Evidence to paste in the PR

- Commands and counts, e.g. `go test ./...` → `ok` per package; Jest →
  `Tests: N passed`.
- CI run link.
- Live smoke (real server + Postgres, or a real web bundle) where the change is
  user-visible.

## Exceptions

If an item does not apply, the PR says which one and where the follow-up lives.
**No silent deferrals.** A deferred item without a named owner and a location is
a failed gate.
