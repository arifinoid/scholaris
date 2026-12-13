# Scholaris

Centralized app for fully-funded overseas scholarships: discover scholarships, see how to apply and which documents are required, track your applications, and get deadline alerts. Bilingual (ID/EN).

## Docs

- [PRD.md](PRD.md) — product requirements
- [TECH_SPEC.md](TECH_SPEC.md) — architecture, data model, API, infrastructure
- [ROADMAP.md](ROADMAP.md) — phases and milestones
- [CLAUDE.md](CLAUDE.md) — guidance for Claude Code
- [docs/adr/](docs/adr/) — architecture decision records

## Repository layout

```
apps/
  api/      Laravel for Go backend (REST API, queue worker, scheduler)
  mobile/   Expo React Native app (Android, iOS, web)
packages/   shared TypeScript types
deploy/     NixOS deployment (Postgres, MinIO, nginx, systemd)
data/       seed data
```

## Requirements

- Go 1.27+
- Laravel CLI (`laravel`)
- Bun 1.2+
- PostgreSQL 16+
- MinIO (S3-compatible storage) for local development

## Development

See `CLAUDE.md` for commands. Each app has its own README.
