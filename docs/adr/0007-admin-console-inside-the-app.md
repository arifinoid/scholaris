# ADR 0007 — Admin console inside the app, as a stack not a tab

Status: accepted
Date: 2026-12-17

## Context

Phases 1–4 shipped the whole product API-first: every scholarship, source, scrape
run and correction report was reachable over `/api/v1/admin/**`, but the only way
to use the admin surface was by hand (HTTP client). Phase 5 has to give an admin
a usable console.

Three shapes were on the table:

1. **Separate admin SPA** (its own Expo web build or a Vite app), reusing the API.
2. **A fifth tab** in the existing bottom tab bar, admin-only.
3. **Screens inside the existing Expo app**, under a role gate, in the root stack.

Two constraints narrowed the choice. The app is one Expo codebase already
shipping Android, iOS and web from one source; and admin is used by a handful of
curators, occasionally and task-by-task (run a scrape, read its log, moderate a
report) rather than browsed daily.

## Decision

Option 3. Admin screens are ordinary screens in `apps/mobile/src/screens/admin/`,
registered in the **root native stack** (`RootNavigator`) with
`headerShown: true`, reached from a card on `ProfileScreen` that renders only when
`useAuthStore(s => s.user?.role) === 'admin'`.

- `AdminGate` wraps every admin screen and renders one of three states: a
  signed-out prompt, a "not an admin" notice, or the children. It is a rendering
  convenience and **never** the security boundary — the server still gates every
  `/admin/**` route with `auth.Via(BearerToken)` + `middleware.RequireAdmin`.
- Every admin route is deep-linkable and renders `AdminGate` first, so a shared
  link degrades to a notice instead of a raw 403.
- No new navigation dependency, no new app target, no second build pipeline.

## Reasons

- **One codebase, one build.** A separate SPA means a second bundler config, a
  second deployment unit in `deploy/`, a second auth/session story and a second
  place to keep i18n in sync. The admin surface is ~12 screens; that cost is not
  justified.
- **The API is unchanged.** Option 3 adds exactly one endpoint
  (`GET /admin/scrape-runs/{id}`) that the mobile surface needed. A SPA would
  have needed the same contract work plus a client.
- **Web comes free.** `react-native-web` already ships the app to the browser, so
  the console is reachable from a desktop browser with no extra work — the form
  fields are text inputs, not native-only pickers.
- **Not a tab.** Admin is a task area, not a destination. A fifth tab would put a
  role-gated dead end in front of every non-admin user (or require conditional tab
  wiring), and would make the admin surface look like a peer of Directory/Tracker.

## Consequences

- The root stack grows by 12 routes; deep links such as
  `admin/scholarships/:id` deliver the path param as a **string**, so
  `src/utils/routeId.ts` normalises it before it reaches the API client. Any new
  parameterized admin route must use it.
- Admin screens share the app's providers (`renderApp`), so a screen test exercises
  the real gluestack theme, i18n and QueryClient wiring.
- Because the console is in the same bundle, an admin-only string key still ships
  to every client. That is acceptable: the keys are labels, not secrets.
- Role gating is enforced server-side; a forged `role` in the local auth store can
  only make the UI show a screen whose every request 403s.

## Alternatives considered

- **Separate admin SPA** — rejected: second build/deploy/auth surface for a
  low-traffic tool; see Reasons.
- **Fifth tab** — rejected: wrong information architecture, and it either exposes
  an empty tab to non-admins or adds conditional tab rendering for no gain.
- **Expo Router admin group** — rejected for now: the app uses the classic
  `React Navigation` stack, and introducing a second navigation paradigm for one
  area is a larger change than the phase. Revisit if the app migrates to Expo
  Router.
- **Native modules per platform for pickers** — rejected: datetimes are ISO-8601
  text fields with format hints and client-side validation. A follow-up may add
  `@react-native-community/datetimepicker`.
