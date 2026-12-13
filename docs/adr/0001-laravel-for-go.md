# ADR 0001 — Backend framework: Laravel for Go

Status: accepted
Date: 2026-12-13

## Context

We need a backend for a REST API, background jobs (scraping, reminders), and an admin surface. The team is small and the product must ship fast. We evaluated raw Go frameworks (Gin/chi) and the Laravel for Go framework.

## Decision

Use **Laravel for Go** (`go.laravel.com`, official Laravel framework for Go, MIT).

## Reasons

- Batteries included: routing, middleware, validation, ORM (models), migrations, queues, task scheduling, mail/notifications, file storage, broadcasting, auth.
- Laravel conventions and documentation reduce onboarding and review cost.
- Built on Go's `net/http`, so standard middleware/handlers still work.

## Consequences

- The framework is **beta** (pre-1.0): APIs may change; pin the version and follow the upgrade guide.
- Requires **Go 1.27+**.
- Ecosystem is younger than PHP Laravel; some packages may not exist yet.

## Alternatives considered

- Raw Gin/chi: more control, but we would rebuild queues, scheduler, ORM tooling, and auth ourselves.
