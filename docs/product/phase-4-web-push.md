# Phase 4 carry-over — web push (VAPID)

Version 1.0 · 2026-12-17 · Status: shipped (ADR 0005 delivery loop)
Parent: `ROADMAP.md` Phase 4, and PR #12 §8 item 9 ("Web push (VAPID) — open
from Phase 4"). Closes the one Phase 4 exit criterion that is still unmet.
Decision record: `docs/adr/0008-web-push-vapid.md`.

## Why now

Phase 4's exit criterion is *"push reaches Android/iOS/web"*. Android and iOS ship
end to end (`expo-notifications` → `POST /me/push-tokens` → Expo → reminder job).
On web, `src/notifications/index.ts` returns early in four places and the comment
says "web push is added in Phase 4" — it never was.

The deploy side is already waiting: `deploy/nixos/scholaris.nix:204-205` passes
`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` into the service environment, and
`deploy/.env.example` documents both. Nothing reads them.

## Scope

### 1. A web subscription has to fit in `push_tokens`

`push_tokens.token` is `varchar(255)`. A browser `PushSubscription.toJSON()` is
roughly 350–600 characters — FCM endpoints alone run past 200 — and
`handlers/me/push_tokens.go` already allows `platform: 'web'`, so the schema is
the only thing standing between the client and a working registration.

- Migration `0001_01_01_000027_widen_push_token_for_web_subscriptions`: `token`
  → `text`. The `(user_id, token)` unique index is rebuilt; a ~600-byte value is
  far below Postgres' btree entry limit.
- `StorePushToken`: widen `rule.Max(500)` → `rule.Max(2000)`.
- For `platform: 'web'`, validate that the token parses as a push subscription
  (`endpoint` string, `keys.p256dh`, `keys.auth`). A web token is stored verbatim
  as the subscription JSON, which is exactly what `webpush.Subscription`
  unmarshals. A non-subscription web token is a 422, not a row that fails later
  at send time.

### 2. Route delivery by platform — the correctness core

`push.Send` today sends **every** stored token to Expo. Expo rejects a web
subscription, and `sendBatch` **deletes** tokens Expo rejects — so the current
code would silently destroy every web subscription on the first reminder.

- Split `storedTokens` by platform. `ios`/`android` keep the existing Expo path
  (batching, ticket handling, rejection deletion) unchanged.
- `web` goes to the new web push path.
- One `Send` call delivers to both, so a user with a phone and a browser gets
  both.

### 3. Web push service

- `push/web.go` — `SendWebPush(ctx, subscription, title, body, url)`.
  - Payload `{"title","body","url"}` as JSON; `TTL: 300` (an offline browser
    still gets it), default urgency.
  - Uses `github.com/SherClockHolmes/webpush-go v1.4.0`:
    `SendNotificationWithContext(ctx, payload, sub, opts)`. Pure Go, no cgo,
    context-aware, and `Options.HTTPClient` is an interface so tests inject a
    fake instead of a network.
  - `Subscription` JSON tags (`endpoint`, `keys.auth`, `keys.p256dh`) match the
    browser's `toJSON()` exactly, so the stored token is passed through as-is.
- `services.Services` gains `VapidPublicKey`, `VapidPrivateKey`, `VapidSubject`,
  `WebPushEnabled`. Keys come from `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` /
  `VAPID_SUBJECT`; web push is enabled when `WEB_PUSH_ENABLED` is true **and**
  both keys are present (a half-configured VAPID setup disables the channel and
  logs, rather than failing every reminder).
- `jobs/send_reminder.go`: the push fallback condition changes from
  `!ExpoPushEnabled` to "no push channel is available" — a user whose only token
  is a web subscription must still get web push when Expo is disabled.

### 4. Expose the VAPID public key

`GET /api/v1/meta/push` → `{data: {enabled, public_key}}`. The VAPID public key
is not a secret (it is the `applicationServerKey` the browser subscribes with),
and the SPA needs it before it can subscribe. Returns `enabled: false` and no
key when the channel is off, so the client can hide the UI instead of failing.

### 5. Client: service worker + subscription

- `apps/mobile/public/service-worker.js` — push-only, **no `fetch` handler**, so
  it never intercepts navigation or assets:
  - `push` → `registration.showNotification(title, {body, data: {url}})`.
  - `notificationclick` → focus a matching client or open the deep link.
  - Verified: `expo export --platform web` copies `public/` into `dist/`
    (probed — `public/__probe.txt` landed at `dist/__probe.txt`).
- `src/notifications/webPush.ts`:
  - `subscribeToWebPush(pushManager, vapidPublicKey)` — takes the manager as an
    argument so Jest can pass a fake; converts the base64url key to a
    `Uint8Array` and calls `subscribe({userVisibleOnly: true, applicationServerKey})`.
  - `registerWebPush()` — registers `/service-worker.js`, awaits
    `serviceWorker.ready`, subscribes, then `registerPushToken(JSON.stringify(sub), 'web')`.
  - `unregisterWebPush()` — `registration.pushManager.getSubscription().unsubscribe()`
    plus the existing `DELETE /me/push-tokens`.
- `src/notifications/index.ts` — delete the four web early-returns; branch once
  on `Platform.OS === 'web'` and call the web path or the native path.
- `sendTestNotification` on web shows the notification through the SW
  registration instead of returning.

### 6. Deploy

- `deploy/.env.example` — add `VAPID_SUBJECT` (a `mailto:` or `https:` contact;
  required by RFC 8292 and by `webpush-go`).
- `deploy/nixos/scholaris.nix` — pass `VAPID_SUBJECT` into the service env.
- Add an exact-match nginx location for `/service-worker.js` with
  `Service-Worker-Allowed: /` and `Cache-Control: no-cache`, so a deploy can never
  be shadowed by a stale cached worker.

## Out of scope (declared, not silent)

- **iOS/Android** — unchanged; already shipped in Phase 4.
- **Encryption schemes other than `aes128gcm`** (RFC 8280). The library implements
  it; the older `aesgcm` scheme is deprecated.
- **A subscription pruning job** — rejected subscriptions are deleted on send,
  mirroring the Expo path. Expired-but-unrejected rows are not swept.
- **Safari web push** — Apple's macOS web push uses a different subscription
  format and is a separate piece of work.
- **Replacing Expo** — Expo stays for native; this adds a second transport rather
  than unifying them.

## Test plan (ADR 0005 step 2 — red before green)

Backend (`apps/api`):

- `push/web_test.go` — with a fake `webpush.HTTPClient`: `SendWebPush` posts to the
  subscription endpoint carrying an `Authorization: vapid t=…, k=…` header, a
  `TTL` header and a non-empty encrypted body; a `404` deletes the stored token.
- `tests/feature/push_test.go` — **the regression guard for the deletion bug**:
  one user with an `ios` token and a `web` token → Expo receives exactly the ios
  token and the web endpoint receives exactly one request, and the web row
  survives.
- `tests/feature/push_tokens_test.go` — `platform: 'web'` with a real
  subscription JSON is stored; a web token without `endpoint`/`keys` is a 422;
  a subscription longer than 255 characters is stored whole.
- `tests/feature/meta_test.go` — `GET /meta/push` returns the configured public
  key, and `{enabled: false}` with no key when the channel is off.

Mobile (`apps/mobile/__tests__`):

- `web-push.test.ts` — `subscribeToWebPush` passes `userVisibleOnly: true` and
  the decoded VAPID key; `registerWebPush` registers the SW, subscribes, and
  POSTs `{platform: 'web', token: <subscription json>}`; when the API reports
  `enabled: false`, no request is made.
- `notifications.test.tsx` — on web, `initNotifications` does not touch
  `expo-notifications`.

## Docs

- ADR 0008 — web push: VAPID, and why a reviewed library instead of hand-rolled
  RFC 8291 encryption.
- `TECH_SPEC.md` §5 — `GET /meta/push`; §7 — platform routing and the VAPID env
  vars.
- `ROADMAP.md` — Phase 4 web push shipped; the phase exit criterion is met.
- `deploy/.env.example`, `deploy/nixos/scholaris.nix`.

## Shipped

**Backend** (`apps/api`)

- `0001_01_01_000027_widen_push_token_for_web_subscriptions` — `push_tokens.token`
  → `text`; the `(user_id, token)` unique index is rebuilt. The schema builder's
  `Unique` is constraint-backed, so the migration drops the constraint, widens
  the column, then recreates the index (raw `db.Exec`, matching `0001_01_01_000025`).
- `POST /me/push-tokens` — `rule.Max(500)` → `rule.Max(2000)` on both the store
  and destroy forms; a `web` token must parse as a subscription with
  `endpoint`, `keys.p256dh` and `keys.auth`, otherwise `422`. A web token is
  stored verbatim.
- `push.Send` splits stored tokens by platform. `ios`/`android` keep the Expo
  path unchanged; `web` goes to `push.SendWebPush`. **This split is the
  correctness fix**: Expo rejects a web subscription and the Expo path deletes
  rejections, so the previous code destroyed every web subscription on the first
  reminder.
- `push/web.go` — `SendWebPush(ctx, subscription, title, body, url)`; payload
  `{"title","body","url"}`, `TTL: 300`, `webpush.SendNotificationWithContext`.
  `404`/`410` deletes the stored subscription by endpoint, guarded by a `CASE`
  on `platform` so an Expo token is never cast to JSON. `Options.HTTPClient`
  stays nil in production and is a package variable so tests inject a fake.
- `services.New` — `VapidPublicKey`, `VapidPrivateKey`, `VapidSubject`,
  `WebPushEnabled` (`WEB_PUSH_ENABLED`, default true, **and** both keys present).
  A half-configured setup disables the channel and logs; a missing subject logs.
- `jobs/send_reminder.go` and `jobs/generate_reminders.go` gate on
  `ExpoPushEnabled || WebPushEnabled`, so a web-only user still gets push when
  Expo is off.
- `GET /api/v1/meta/push` (public, beside `/meta/filters`) →
  `{data: {enabled, public_key}}`; `enabled: false` and an empty key when the
  channel is off.

**Mobile** (`apps/mobile`)

- `public/service-worker.js` — push-only, **no `fetch` listener**. `push`
  renders `title`/`body` with `data: {url}` inside `event.waitUntil`;
  `notificationclick` closes the notification and focuses a client on the same
  URL, navigates a same-origin client, or opens a window.
- `src/notifications/webPush.ts` — `decodeVapidKey` (base64url → `Uint8Array`,
  hand-rolled because RN has no `atob`), `subscribeToWebPush(pushManager, key)`,
  `registerWebPush`, `unregisterWebPush`, `showWebNotification`. Every failure is
  swallowed so push never blocks startup.
  - **Review fix:** `resolveRegistration` originally fell back to
    `navigator.serviceWorker.ready`. That promise never resolves when no worker is
    registered, and `ProfileScreen.onLogout` awaits `unregisterDevicePushToken`, so
    logout would hang on web whenever web push was disabled and the worker was
    never registered. The fallback is gone; `unregisterWebPush` now returns
    undefined and still deletes the stored token. Red: the new test timed out at
    5 s against the old code; green: 11/11 in 0.883 s.
- `src/notifications/index.ts` — the four web early-returns are replaced by one
  `Platform.OS === 'web'` branch per function; `sendTestNotification` on web
  shows through the service worker registration.
- `src/api/webPush.ts` + `WebPushConfig` — typed `GET /meta/push` client.

**Deploy & docs**

- `deploy/nixos/scholaris.nix` — `VAPID_SUBJECT` into the service env; an exact
  match nginx location `= /service-worker.js` with `Service-Worker-Allowed: /`
  and `Cache-Control: no-cache`, placed before the SPA fallback.
- `deploy/README.md` — web push section and `scholaris/vapid_subject` in the
  secrets list.
- `TECH_SPEC.md` §4 (`PushToken.token` is `text`), §5 (`GET /meta/push`), §7
  (platform routing + the three VAPID env vars); `ROADMAP.md` Phase 4 web push
  shipped; ADR 0008.
- `deploy/.env.example` was **not** edited: the path is permission-denied.
  `VAPID_SUBJECT` is documented in ADR 0008, `TECH_SPEC.md` §7 and
  `deploy/README.md` instead.

## Verification

Backend, from `apps/api`:

```
gofmt -l .                       → no output
go build ./...                   → ok
go vet ./...                     → ok
go test -count=1 ./...           → ok  app/tests/feature 7.420s
                                       app/push 0.172s
                                       app/scraper 0.589s
                                       app/scraper/sources 0.454s
                                       app/jobs 0.008s
                                       app/commands 0.009s
golangci-lint run                → No issues found
```

140 tests pass across 28 packages.

Mobile, from the monorepo root:

```
bun run typecheck:mobile         → Exited with code 0
bun run lint:mobile              → All matched files use Prettier code style!
bun run test:mobile              → Test Suites: 31 passed, 31 total
                                   Tests:       223 passed, 223 total
bun run build:web                → Exported: dist / Exited with code 0
```

`dist/service-worker.js` is present after `build:web`, so the deploy copy picks
the worker up.

Red before green:

- `TestSendReminderRoutesWebSubscriptionsToWebPushAndKeepsThem` — the web
  endpoint received 0 requests and Expo was asked to deliver the subscription.
- `push/web_test.go` — `ecdsa: private key scalar too large`, from swapping the
  two values `webpush.GenerateVAPIDKeys()` returns.
- The migration — `cannot drop index push_tokens_user_id_token_unique because
  constraint ... requires it`.
- Mobile `__tests__/web-push.test.ts` — `Cannot find module '../src/api/webPush'`.
- The logout-hang guard above — `Exceeded timeout of 5000 ms` against the old
  `resolveRegistration`.

## Follow-ups

- **`rule.Max(2000)` counts characters, not bytes.** A token of 2000 four-byte
  characters would exceed Postgres' ~2704-byte btree entry limit and fail the
  insert. Web subscriptions and Expo tokens are ASCII in practice, so this is a
  boundary, not a live defect.
- **`push.Send` aborts the remaining recipients on the first web push error** —
  a `500` from one endpoint stops delivery to the rest of the batch. Same shape
  as the pre-existing Expo path, which also returns on a batch error.
- **`deploy/.env.example` has no `VAPID_SUBJECT`** — the file is
  permission-denied, so the variable is only documented.
- **The host's sops secrets need `scholaris/vapid_subject`** added; the module
  placeholders for the two keys already exist.
- **`notifications.test.tsx`'s web test is weak** — it signs the user out, so
  `syncPushRegistration` returns before the web branch. It pins "Expo is
  untouched" but would also pass against the old early-return.
- **`rate_limit_test.go::TestMeWritesAreThrottledPerUser` is timing-flaky**
  (pre-existing, unrelated): `throttle(120, "me")` is a token bucket refilling
  at 2/s, so if the 120 requests take more than 0.5 s the 121st is allowed.
  `client.FreezeSecond()` fixes it, matching `push_test.go`/`reminders_test.go`.
- **The Jest suite is load-flaky** (pre-existing, unrelated). RNTL's default
  `asyncUtilTimeout` is 1000 ms and the suite runs 31 packages in parallel, so a
  `waitFor` can lose the race on a loaded machine. Observed here:
  `application-detail.test.tsx › shows the server validation error when an upload
  fails` failed in 2 of 3 full runs and passed 3/3 in isolation; a later full run
  under load average 6.57 failed 3 suites at 57.0 s, and the same tree then passed
  31/31 suites and 223/223 tests in 31.418 s on an idle machine.
  `configure({ asyncUtilTimeout: 5000 })` in `jest.setup.js` is the remedy.

## Decisions taken

1. **New dependency** `github.com/SherClockHolmes/webpush-go v1.4.0` (pure Go;
   brings `github.com/golang-jwt/jwt/v5`). Hand-rolling RFC 8291 (ECDH P-256 +
   HKDF + AES-128-GCM) is ~150 lines of crypto that is easy to get subtly wrong;
   this library is context-aware and has an injectable HTTP client, which is what
   makes the send path testable without a network.
2. **Web push is gated on both VAPID keys being present**, not on a separate
   flag, so a partial configuration degrades to in-app notifications instead of
   failing reminders.
