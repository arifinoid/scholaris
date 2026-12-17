package push

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"

	"github.com/SherClockHolmes/webpush-go"
	"go.laravel.com/model"

	"app/models"
	"app/services"
)

// webPushTTL is how long a push service may keep an offline browser's
// notification before discarding it.
const webPushTTL = 300

// WebPushHTTPClient is the transport used to deliver web push. It stays nil in
// production, which makes webpush-go use its default client; tests set it to a
// fake so delivery never touches the network.
var WebPushHTTPClient webpush.HTTPClient

// SendWebPush delivers title and body to one web push subscription. A browser
// stores its PushSubscription as JSON with endpoint/keys.auth/keys.p256dh, which
// is exactly what webpush.Subscription unmarshals, so the stored token is passed
// through as-is. A subscription the push service reports as gone (404/410) is
// deleted, mirroring how the Expo path drops rejected device tokens.
func SendWebPush(ctx context.Context, subscription webpush.Subscription, title, body, url string) error {
	svc := services.From(ctx)

	payload, err := json.Marshal(map[string]string{
		"title": title,
		"body":  body,
		"url":   url,
	})
	if err != nil {
		return fmt.Errorf("push: encoding web push payload: %w", err)
	}

	res, err := webpush.SendNotificationWithContext(ctx, payload, &subscription, &webpush.Options{
		HTTPClient:      WebPushHTTPClient,
		Subscriber:      svc.VapidSubject,
		TTL:             webPushTTL,
		VAPIDPublicKey:  svc.VapidPublicKey,
		VAPIDPrivateKey: svc.VapidPrivateKey,
	})
	if err != nil {
		return fmt.Errorf("push: web push request failed: %w", err)
	}

	if res.Body != nil {
		defer func() { _ = res.Body.Close() }()
	}

	if res.StatusCode == http.StatusNotFound || res.StatusCode == http.StatusGone {
		if err := deleteWebToken(ctx, subscription.Endpoint); err != nil {
			return err
		}

		slog.WarnContext(ctx, "push: the web push service reported a subscription as gone, deleted it",
			"endpoint", subscription.Endpoint)

		return nil
	}

	if res.StatusCode >= http.StatusMultipleChoices {
		return fmt.Errorf("push: web push returned %d", res.StatusCode)
	}

	return nil
}

// deleteWebToken drops the stored subscription whose endpoint matches. The token
// column also holds Expo tokens, which are not JSON, so the cast is guarded by a
// CASE on the platform; a bare token::json would fail the whole statement on the
// first device token.
func deleteWebToken(ctx context.Context, endpoint string) error {
	_, err := model.Query[models.PushToken]().
		WhereRaw("CASE WHEN platform = ? THEN token::json->>'endpoint' END = ?", string(models.PlatformWeb), endpoint).
		Delete(ctx)

	return err
}
