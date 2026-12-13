## Description

What changed and why. Link the issue or phase acceptance criteria.

## Checklist

- [ ] Tests added/updated: `go test ./...` and `bun run test` green.
- [ ] Lint green: `go vet ./...` (or `golangci-lint run`), `bun run lint`.
- [ ] Migrations included, reversible, and run on staging.
- [ ] New/changed data has a source + timestamps.
- [ ] ID/EN strings consistent; no hardcoded UI copy.
- [ ] Docs/ADR updated for decisions or scope changes.
- [ ] No secrets, credentials, or debug output committed.

## Review notes

- Areas to focus on:
- How to verify manually (endpoints/screens):
- Risk and rollback:
