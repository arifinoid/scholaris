# ADR 0003 — Client: Expo React Native + react-native-web

Status: accepted
Date: 2026-12-13

## Context

Scholaris must ship on Android, iOS, and web. We want one codebase and a native feel on mobile.

## Decision

Use **Expo React Native** with **`react-native-web`** for the web target, and **gluestack-ui** for components.

## Reasons

- One codebase for three platforms.
- Expo handles push notifications (Expo Push → FCM/APNs) and the build/release pipeline.
- gluestack-ui provides universal components for RN and web.
- i18next covers ID/EN.

## Consequences

- Web is not SEO-first like a Next.js site; acceptable for this product (app-like, share links).
- Native modules outside Expo's support may require prebuilding.
- The default Laravel for Go web scaffold (Inertia + React) is not used for the client; the backend is a REST API.

## Alternatives considered

- Separate native apps: higher cost, slower iteration.
- Flutter: different language/ecosystem; team preference is React.
