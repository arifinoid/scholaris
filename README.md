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
- Bun 1.2+
- [just](https://just.systems) (`just --list` drives the common tasks)
- PostgreSQL 17 on `127.0.0.1:5432` (user `scholaris`, password `scholaris`), **or** Docker for `just infra-up`
- Optional: a local Android SDK + JDK 17 for `just android`; an Expo account for `just android-apk`

## Development

```bash
just db          # create the dev database, migrate, seed
just api         # HTTP server at http://127.0.0.1:8000
just worker      # queue worker (reminders, mail, scrape jobs)
just web         # web app (react-native-web) at http://127.0.0.1:8081
just dev         # db + API + worker together
just dev-web     # db + API + web together
```

`just --list` shows every recipe, including the checks (`just test`, `just lint`,
`just typecheck`, `just build-web`) and the Android ones:

```bash
just android-go      # open the app on a phone with Expo Go — no build needed
just android         # build + install a debug APK on a USB-connected device
just android-apk     # cloud build, prints a link to sideload an APK
```

`docker-compose.yml` is optional; the recipes default to a PostgreSQL already on
`127.0.0.1:5432`. See `CLAUDE.md` and `apps/api/AGENTS.md` for more.
