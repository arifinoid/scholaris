# ADR 0008 — Web push over VAPID, routed by platform

Status: accepted
Date: 2026-12-17

## Context

Phase 4 shipped native push end to end — `POST /me/push-tokens`, Expo delivery,
a `push` reminder channel generated only for users with a token — but web push
was left as a follow-up. On web the client returned early in four places, so the
Phase 4 exit criterion *"push reaches Android/iOS/web"* was not met.

Storing a web subscription is not enough. `push_tokens.token` was `varchar(255)`,
while a browser `PushSubscription.toJSON()` runs to a few hundred characters.
More importantly, `push.Send` sent **every** stored token to Expo, and `sendBatch`
**deletes** the tokens Expo rejects. Expo cannot deliver a web subscription, so
the first reminder would have silently deleted every web subscription.

## Decision

Add a second transport rather than replacing Expo, and route delivery by the
token's platform.

- `push_tokens.token` widens to `text`; a web token is stored **verbatim** as the
  subscription JSON, which is exactly what `webpush.Subscription` unmarshals.
  Registration rejects a `web` token that is not a subscription with
  `endpoint`, `keys.p256dh` and `keys.auth`, so a malformed row cannot reach send
  time.
- `push.Send` splits stored tokens by platform. `ios`/`android` keep the Expo
  path unchanged; `web` goes to `push.SendWebPush`. One call delivers to both, so
  a user with a phone and a browser is reached on both.
- Web push uses `github.com/SherClockHolmes/webpush-go v1.4.0` with
  `SendNotificationWithContext`, `TTL: 300`, payload `{"title","body","url"}`.
  A `404`/`410` from the push service deletes the stored subscription, mirroring
  the Expo rejection path.
- Keys come from `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT`.
  Web push is enabled when `WEB_PUSH_ENABLED` is true **and** both keys are
  present; a half-configured setup disables the channel and logs instead of
  failing every reminder.
- `GET /api/v1/meta/push` publishes `{enabled, public_key}`. The VAPID public key
  is not a secret — it is the `applicationServerKey` the browser subscribes with
  — but it is only published when the channel is on, so the client hides the UI
  instead of failing.

## Reasons

- **Routing is the correctness fix, not an optimisation.** Expo rejects a web
  subscription and the Expo path deletes rejections. Without a platform split,
  web push cannot be stored at all without data loss.
- **A reviewed library over hand-rolled RFC 8291.** ECDH P-256 + HKDF +
  AES-128-GCM is ~150 lines of crypto that is easy to get subtly wrong.
  `webpush-go` is pure Go (no cgo), context-aware, and its `Options.HTTPClient`
  is an interface, which is what makes the send path testable without a network.
- **The stored token is the subscription.** Reusing `push_tokens` avoids a
  second table and a second registration endpoint; the platform column already
  existed and the handler already accepted `web`.
- **Publish the public key, not the whole config.** The client needs the key
  before it can subscribe; the private key and subject never leave the server.

## Consequences

- A web-only user gets push when Expo is disabled, because the in-app fallback
  keys off *no push channel available*, not off `EXPO_PUSH_ENABLED`. A user whose
  token platform is disabled while another channel is on is skipped rather than
  falling back; that is a misconfiguration, not a normal path.
- `push_tokens.token` is `text`, so it is no longer bounded by 255 characters.
  The `(user_id, token)` unique index is rebuilt; a ~600-byte value is far below
  Postgres' btree entry limit.
- The deployment must set `VAPID_SUBJECT` (a `mailto:` or `https:` contact) as
  well as the two keys; `deploy/.env.example` is permission-blocked, so the
  variable is documented here, in `TECH_SPEC.md` §7 and in `deploy/README.md`.
- `webpush-go` brings `github.com/golang-jwt/jwt/v5`. Both are pure Go.
- Safari macOS web push uses a different subscription format and is out of
  scope, as is a pruning job for expired-but-unrejected rows.

## Alternatives considered

- **Hand-rolled RFC 8291 encryption** — rejected: subtle crypto bugs are the
  failure mode, and the reviewed library is injectable for tests.
- **One unified transport behind Expo** — rejected: Expo does not serve browsers;
  a second transport is required.
- **A separate `web_push_subscriptions` table** — rejected: it duplicates the
  registration endpoint and the ownership rules for no gain while the platform
  column already discriminates.
- **Gate web push on a separate flag only** — rejected: a partial configuration
  would then either fail reminders or require a third state; requiring both keys
  plus one flag keeps the failure mode explicit.
