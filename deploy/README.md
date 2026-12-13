# Deployment

Scholaris runs on a self-hosted NixOS VPS. The NixOS module lives in
`nixos/scholaris.nix`; it is imported by the host configuration (see below).

> Status: module written and syntax/type-checked against nixpkgs, but **not yet
> applied to a running host**. First staging apply is still to be done.

## Components

- `apps/api` — Go binary (Laravel for Go): HTTP server, queue worker, scheduler.
- PostgreSQL 17 — primary database.
- MinIO — S3-compatible object storage for user documents.
- nginx — TLS termination and reverse proxy.

Postgres and MinIO are managed by the module by default so a staging host can be
brought up from this repo alone. On a shared host that already runs them, set
`services.scholaris.enablePostgres = false;` / `enableMinio = false;`.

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
| `scholaris-migrate` | `scholaris migrate`, oneshot run by the deploy job |

## Release layout

The module does not build the Go binary. CI builds it and the deploy job uploads
it, following the same pattern as the other VPS apps:

```
/srv/scholaris/current/scholaris     # executable (path set by services.scholaris.binary)
/var/lib/scholaris/                  # persistent state (MinIO data, logs)
/etc/scholaris.env                   # rendered from sops at activation
```

Deploy steps: upload the binary, run `systemctl start scholaris-migrate`, then
restart `scholaris-api` and `scholaris-queue`.

## Secrets

Secrets live in NixOS secrets (sops-nix), never in git. The module reads:

- `scholaris/app_key`, `scholaris/db_password`, `scholaris/s3_access_key`,
  `scholaris/s3_secret_key`, `scholaris/resend_api_key`,
  `scholaris/google_client_id`, `scholaris/google_client_secret`,
  `scholaris/service_token`, `scholaris/vapid_public_key`,
  `scholaris/vapid_private_key` — rendered into `/etc/scholaris.env`.
- `scholaris-minio-root` — a sops secret containing `MINIO_ROOT_USER` /
  `MINIO_ROOT_PASSWORD` (EnvironmentFile format) for MinIO.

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

Daily Postgres dump + MinIO bucket snapshot. Test restores regularly.
