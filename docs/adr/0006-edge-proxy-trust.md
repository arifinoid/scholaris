# ADR 0006 — Edge: trust the loopback proxy, pin CORS

Status: accepted
Date: 2026-12-16

## Context

The app is served behind nginx on the same host (`deploy/nixos/scholaris.nix`
proxies to `127.0.0.1`). Laravel for Go's `Middleware.Proxies` zero value trusts
**no** proxies and strips every `X-Forwarded-*` header from incoming requests
(`web/proxy.go`). The application never set it.

Consequences, found in the Phase 4 security review:

- `r.IP()` returned `127.0.0.1` for every visitor, because nginx connects from
  loopback. The auth throttle — 20/min per client — keyed on that address, so
  **one** client could exhaust the bucket and lock out login for everyone. The
  per-user bucket still worked, but the per-IP bucket was effectively global.
- `middleware.HandleCORS` with its zero value allows every origin, method and
  header on `api/*`. Nothing in the deployment needs that: the web app and the
  API are served from one origin.

Both are defaults that are safe in a Laravel Cloud-style managed environment and
wrong for a self-hosted nginx deployment.

## Decision

Read the edge settings from the environment in `bootstrap.Options.Configure` and
apply them in `Middleware`, so the rate limiter sees the real visitor address and
cross-origin access is an explicit allowlist.

- `APP_TRUSTED_PROXIES` — defaults to `127.0.0.1,::1`. Trusting loopback is safe
  here because nginx appends the client address with
  `$proxy_add_x_forwarded_for`; a client-supplied `X-Forwarded-For` is replaced,
  not honoured.
- `APP_CORS_ORIGINS` — defaults to the Expo web dev origins
  (`http://localhost:8081`, `http://127.0.0.1:8081`). A deployed instance serves
  web and API from one origin and needs no cross-origin access.
- The report endpoint is throttled per **user** (30/min) rather than per IP, so a
  shared address cannot silence a logged-in reporter.

`Configure` runs before `Middleware` in `laravel.New`, so the values are captured
in closures and the ordering is relied upon deliberately.

## Reasons

- Fixes the collapse with the smallest change: two env vars, no new service.
- Keeping loopback as the default means the deployment works before anyone reads
  the configuration, instead of failing open or closed on a default nobody set.
- The throttle key is the whole point of a throttle; an untrusted proxy makes it
  a denial-of-service primitive against the deployment itself.

## Consequences

- Moving the app behind a proxy on a different host requires setting
  `APP_TRUSTED_PROXIES` to that proxy's address, or the visitor address collapses
  again. Documented in `deploy/README.md` → "Edge: proxy trust and CORS".
- CORS is closed by default; a separately hosted web client must be added to
  `APP_CORS_ORIGINS`.
- `apps/api/.env.example` could not be updated in the same change (the path is
  denied by the project's permission settings), so the variables are documented
  in `deploy/README.md` and `TECH_SPEC.md` §8. Declared as a follow-up in PR #10.

## Alternatives considered

- **Trust all proxies (`"*"`)**, the Laravel Cloud default: restores the visitor
  address but also honours a client-sent `X-Forwarded-For` from anyone who can
  reach the app directly, letting a caller rotate its throttle key.
- **Leave `Proxies` unset and throttle by user only**: removes the shared-bucket
  hazard but gives guests no rate limit at all on the public endpoints.
- **Terminate TLS/serve the web app on a separate origin**: larger change, and it
  would still need an explicit CORS allowlist.
