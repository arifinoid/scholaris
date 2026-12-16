# ADR 0004 — Scraper pipeline

Status: accepted
Date: 2026-12-16

## Context

The catalog has to stay current: deadlines move, schemes open and close, and pages change. Relying on admins to enter every scholarship by hand does not scale past a few dozen rows, and a silent parser change would otherwise corrupt curated data.

## Decision

Run the scraper **inside the same Laravel for Go application** — a scheduled `DispatchScrapers` job (hourly) that enqueues one `ScrapeSource` queued job per source whose `scrape_interval_minutes` has elapsed.

- **Adapters** live in `apps/api/scraper/sources/<key>.go`, registered in `sources.All` by `scraper_key`. Each fetches its own page, parses it with `golang.org/x/net/html`, and runs its own sanity check.
- **One run row per scrape** in `scrape_runs`, recording status, timings, `duration_ms`, fetched/created/updated/skipped counts, and `meta.stale_count`.
- **Scraped rows are written as `draft`** and never published automatically.
- **Protected overwrite:** a row with `verified_at` set is curated by an admin; a scrape only refreshes `last_scraped_at`.
- **Stale detection:** after a successful run, any of the source's rows the run did not touch is flagged `stale_flag`.
- **Failure handling:** fetch error or non-2xx → `health_status = down`; sanity failure → `degraded` with **no writes**. Both insert a `scraper` notification for every admin.

## Reasons

- One deployable and one source of truth; no separate scraper service to operate.
- The database queue is already in use for reminders, so scraping adds no infrastructure.
- Draft-only writes plus protected overwrite mean a broken parser can add rows but can never silently rewrite curated ones.
- `scrape_runs` gives admins the observability they need to trust the data before the admin UI exists.

## Consequences

- Scraped rows need an admin to publish them, so a new source is not visible until reviewed.
- Parsers are coupled to page markup; each adapter owns a sanity check so a markup change degrades one source instead of corrupting data.
- Staleness is inferred from "the run did not touch this row", so a row the source still lists under a changed `external_id` is flagged stale rather than duplicated. Adding a unique index on `(source_id, external_id)` would harden this.
- No politeness delay between sources yet; the hourly cadence and one-request-per-adapter keep load negligible.

## Alternatives considered

- **External scraping service / browser automation:** more moving parts, JS-rendered pages would need a headless browser; the four priority sources are server-rendered.
- **Community edits only:** no freshness guarantee; the catalog would drift.
- **Publish scraped rows directly:** risks exposing wrong deadlines and amounts.
