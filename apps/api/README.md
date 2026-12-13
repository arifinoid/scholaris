# Scholaris API

REST API for **Scholaris** — a centralized app for fully-funded overseas
scholarships (directory, how to apply, required documents, personal application
tracker, and deadline alerts). Bilingual ID/EN clients live in `apps/mobile`.

Built with [Laravel for Go](https://laravel.com/go) (beta). Go 1.27+ required.

## Requirements

- Go 1.27+
- PostgreSQL 17
- (optional) MinIO / S3 for document storage
- (optional) Resend or SMTP for reminder email

## Getting started

```bash
cp .env.example .env          # fill DATABASE_URL and APP_KEY
go run .                      # start the HTTP server (also runs migrations/seed on boot)
# or, with the Laravel CLI installed:
laravel migrate
laravel db:seed
laravel queue:work            # reminder/mail jobs
laravel schedule:run          # scheduler (cron runs this every minute)
```

Feature tests use a real Postgres database:

```bash
go test ./...
```

## API

All endpoints are prefixed with `/api/v1`. Lists return `{ data, meta }`; errors
return `{ message, errors }`; datetimes are UTC ISO-8601.

| Method | Path | Notes |
|---|---|---|
| GET | `/up` | Health check (no auth) |
| GET | `/api/v1/health` | Health payload |
| GET | `/api/v1/version` | Framework version |
| GET | `/api/v1/scholarships` | Directory listing |
| POST | `/api/v1/auth/register` | Email/password registration |
| POST | `/api/v1/auth/login` | Email/password login (Bearer token) |
| POST | `/api/v1/auth/logout` | Revoke token (Bearer) |
| GET | `/api/v1/auth/google` | Start Google OAuth |
| GET | `/api/v1/auth/google/callback` | Google OAuth callback |
| GET | `/api/v1/admin/ping` | Admin probe (Bearer + admin role) |

See `TECH_SPEC.md` §5 for the full endpoint contract.

## Configuration

Key env vars (see `.env.example`): `APP_KEY`, `DATABASE_URL`,
`QUEUE_CONNECTION=database`, `FILESYSTEM_DISK=s3` with the `AWS_*` variables
(MinIO), `MAIL_MAILER=resend`, `GOOGLE_CLIENT_ID/SECRET`, `SERVICE_TOKEN`,
`VAPID_*`.

## Data & sources

Every scholarship carries a `Source` and timestamps. Seeded data lives in
`data/scholarships.seed.json` (outside this app, loaded by the seeder).
Scraped data exposes `stale_flag` and the source `health_status`.

## License

MIT.
