# Deployment

Scholaris runs on a self-hosted NixOS VPS. The NixOS module lives in
`nixos/scholaris.nix`; it is imported by the host configuration (see below).

> Status: applied to the production VPS (`scholaris.arifinoid.web.id`) from the
> `nixos` host repository, which imports this module.

## Components

- `apps/api` — Go binary (Laravel for Go): HTTP server, queue worker, scheduler.
- PostgreSQL 17 — primary database.
- Object storage — S3-compatible storage for user documents: a local **MinIO**
  service by default, or a **Cloudflare R2** bucket in production.
- nginx — TLS termination, the react-native-web export, and a reverse proxy for
  the API.

Postgres and MinIO are managed by the module by default so a staging host can be
brought up from this repo alone. On a shared host that already runs them, set
`services.scholaris.enablePostgres = false;` / `enableMinio = false;` and
declare the role/database yourself.

MinIO's data lives in `/var/lib/minio/scholaris` (not the 0750 service home,
which the `minio` user cannot traverse). The bucket named by
`services.scholaris.minioBucket` is created by `scholaris-minio-init` on first
boot; the S3 disk does not create it itself.

### Web app

The mobile app exports a static web build (`just build-web` → `apps/mobile/dist`).
nginx serves it from `services.scholaris.webRoot` (default
`/srv/scholaris/web`, next to the release — not under the 0750 state
directory, which the nginx user cannot traverse) and proxies `/api/` and `/up`
to the Go API, so the web app and the API share one origin — no CORS, and
session cookies work.

`/scholarships/<slug>` is a client-side route, so nginx falls back to
`index.html` for unknown paths (`try_files $uri $uri/ /index.html`). Without that
fallback a shared link would 404 on a fresh visit or a refresh. `/_expo/` assets
are served with a long immutable cache; `index.html` is never cached.

The export is uploaded to `webRoot` as part of the deploy (see
[Continuous deployment](#continuous-deployment) below). By hand that is:

```bash
just build-web
rsync -a --delete apps/mobile/dist/ root@<vps>:/srv/scholaris/web/
```

### Object storage

`services.scholaris.storageProvider` picks the backend:

| Provider | What it does |
|---|---|
| `"minio"` (default) | Manages a local MinIO on `127.0.0.1:9000`; self-hosted staging. |
| `"r2"` | Points at Cloudflare R2; no local MinIO service is started. |

Both are S3-compatible, so the application and its uploads/downloads code are
identical — only the endpoint, region and credentials differ. For R2 set:

```nix
services.scholaris.storageProvider = "r2";
services.scholaris.r2AccountID = "your-account-id";
services.scholaris.r2Bucket = "scholaris";
```

`r2AccountID` builds the endpoint `https://<account>.r2.cloudflarestorage.com`,
and the region is set to `auto` as R2 requires. The R2 API token goes in the
**same** `scholaris/s3_access_key` / `scholaris/s3_secret_key` secrets that
MinIO uses, so switching providers needs no new secrets. The bucket must be
**private** — downloads are authorized by the API and streamed through
`GET /api/v1/me/documents/{id}/download`, never served from a public URL.

### Edge: proxy trust and CORS

nginx proxies to the API over loopback, so the application trusts loopback as a
reverse proxy and reads the real visitor address from `X-Forwarded-For`. That
address is what the rate limiter keys on — without proxy trust every visitor
would collapse to `127.0.0.1` and share a single auth bucket, so one client could
lock out login for everyone.

| Variable | Default | Meaning |
|---|---|---|
| `APP_TRUSTED_PROXIES` | `127.0.0.1,::1` | Comma-separated proxies whose `X-Forwarded-*` headers are honoured. Set this if the API moves behind a non-loopback load balancer. |
| `APP_CORS_ORIGINS` | `http://localhost:8081,http://127.0.0.1:8081` | Browser origins allowed to call the API. Only needed for the Expo web dev server; the deployed web app is same-origin. |

Both are plain environment variables — no NixOS option is required, because the
defaults match this module's own nginx. Add them to `/etc/scholaris.env` (or
sops) to override.

### Push

Reminders are delivered through Expo Push for `ios`/`android`, which needs no
credential, so it is on by default.
`services.scholaris.pushEnabled = false;` renders `EXPO_PUSH_ENABLED=false`, and
push reminders fall back to in-app notifications instead. Device tokens are
stored per user and deleted when Expo rejects them.

Browsers use web push (VAPID) instead. It is enabled when `WEB_PUSH_ENABLED` is
true (the default) **and** both `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are
set; `VAPID_SUBJECT` is the `mailto:` or `https:` contact RFC 8292 requires. The
keys come from `webpush.GenerateVAPIDKeys()` (base64url). A browser subscription
is stored as JSON and routed away from Expo, because Expo rejects it and the
Expo path deletes rejections. `GET /api/v1/meta/push` publishes the public key so
the client can subscribe; when the channel is off it reports `enabled: false`.
nginx serves `/service-worker.js` with `Service-Worker-Allowed: /` and
`Cache-Control: no-cache`. See ADR 0008.

Postgres listens on localhost only. The module's `pg_hba.conf` uses loopback-only
`trust` so no password hash has to be generated at eval time; the `scholaris`
role owns the `scholaris` database. Tighten this to md5/scram (and set the role
password via `ensureUsers.ensureClauses.password`) if the host is shared.

## Units

| Unit | Purpose |
|---|---|
| `scholaris-api` | HTTP server (`scholaris`) |
| `scholaris-queue` | `scholaris queue:work` |
| `scholaris-scheduler` | `scholaris schedule:run`, every minute (systemd timer) |
| `scholaris-migrate` | `scholaris migrate --force`, oneshot run by the deploy job |

## Release layout

The module does not build the Go binary. CI builds it and the deploy job uploads
it, following the same pattern as the other VPS apps:

```
/srv/scholaris/current/scholaris          # executable (services.scholaris.binary)
/srv/scholaris/current/data/*.seed.json   # catalog seed, resolved by db:seed
/var/lib/scholaris/                       # persistent state (logs)
/srv/scholaris/web/                      # react-native-web export (services.scholaris.webRoot)
/var/lib/minio/scholaris/                 # MinIO objects
/etc/scholaris.env                        # rendered from sops at activation
```

`current` is a symlink to `releases/<sha>`, so a rollback is a re-point plus a
restart.

Deploy steps: upload the binary and `data/` into a new release, flip `current`,
upload the web export to `webRoot`, run `systemctl start scholaris-migrate`, then
restart `scholaris-api` and `scholaris-queue`. nginx needs no restart — it reads
the files from disk.

## Continuous deployment

Merging to `main` redeploys production. `.github/workflows/deploy.yml` runs after
`CI` on `main` concludes successfully (`workflow_run`), so a red build never
reaches the VPS; `workflow_dispatch` redeploys a chosen ref and is the rollback
lever.

Each run builds both artefacts from the exact commit CI verified, uploads them to
`releases/<sha>/`, snapshots the current web export to `web.prev`, swaps
`/srv/scholaris/web/`, flips `current`, runs `scholaris-migrate`, restarts the API
and the queue worker, then checks `https://<domain>/api/v1/health` **through nginx
on the host** (`--resolve` pins the name to loopback, so the API port is not
duplicated in the workflow). Any failure runs the rollback step, which restores
the previous release and the snapshotted web export. The five newest releases are
kept.

Secrets (repository settings → secrets): `VPS_HOST` (`root@<vps>`) and
`VPS_SSH_KEY`, the same `github-actions-deploy` key the other VPS apps use. The
key authenticates as root, so it is a full-root credential — rotate it like one.

Manual equivalent, when the workflow cannot be used:

```bash
just build-web
cd apps/api && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
  go build -trimpath -ldflags='-s -w' -o /tmp/scholaris .
rsync -az /tmp/scholaris root@<vps>:/srv/scholaris/releases/<sha>/scholaris
rsync -az data/ root@<vps>:/srv/scholaris/releases/<sha>/data/
rsync -a --delete apps/mobile/dist/ root@<vps>:/srv/scholaris/web/
ssh root@<vps> "ln -sfn /srv/scholaris/releases/<sha> /srv/scholaris/current"
ssh root@<vps> "systemctl start scholaris-migrate && \
  systemctl restart scholaris-api scholaris-queue"
```

### Follow-ups

- The web root is fixed, not per-release, so the web swap is not atomic with the
  `current` flip. A failure between the two leaves the new export paired with the
  old API; the rollback step undoes it, but the window is visible. Pointing
  `webRoot` at `current/web` would make the whole deploy a single symlink flip.
- The deploy key is shared with the other VPS apps and is unrestricted root. A
  forced command (`command=` in `authorized_keys`) would contain a leak.

Seed the catalog once, on an empty database, and leave the `database` seeder
(the `test@example.com` account) out of a production deploy:

```bash
scholaris db:seed --force sources
scholaris db:seed --force scholarships
scholaris db:seed --force scholarshipdetails
```

## Secrets

Secrets live in NixOS secrets (sops-nix), never in git. The module reads:

- `scholaris/app_key`, `scholaris/db_password`, `scholaris/s3_access_key`,
  `scholaris/s3_secret_key`, `scholaris/resend_api_key`,
  `scholaris/google_client_id`, `scholaris/google_client_secret`,
  `scholaris/service_token`, `scholaris/vapid_public_key`,
  `scholaris/vapid_private_key`, `scholaris/vapid_subject` — rendered into
  `/etc/scholaris.env`.
  `s3_access_key` / `s3_secret_key` hold whichever bucket the configured
  `storageProvider` uses: the MinIO credentials or the Cloudflare R2 API token.
- `scholaris-minio-root` — a sops secret containing `MINIO_ROOT_USER` /
  `MINIO_ROOT_PASSWORD` (EnvironmentFile format) for MinIO. Only read when
  `storageProvider = "minio"`.

See `.env.example` for the equivalent plain-environment variables.

## Importing the module

In the host flake:

```nix
{
  inputs.scholaris = { url = "github:arifinoid/scholaris"; };
  # ...
  imports = [ inputs.scholaris.nixosModules.scholaris ];
  services.scholaris = {
    enable = true;
    domain = "scholaris.example";
    adminEmail = "you@example.com";
  };
}
```

## Migrations

Run `systemctl start scholaris-migrate` on deploy, then seed if the database is
empty. A failed migration stops the deploy instead of letting the API serve a
half-migrated schema.

## Backups

Daily Postgres dump + a snapshot of whichever bucket holds documents (the local
MinIO data directory, or the R2 bucket via R2's own export/backup tooling).
Test restores regularly.
