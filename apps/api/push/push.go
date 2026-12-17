// Package push delivers notifications through Expo for native apps and through
// web push (VAPID) for browsers.
package push

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"

	"github.com/SherClockHolmes/webpush-go"
	"go.laravel.com/httpclient"
	"go.laravel.com/model"

	"app/models"
	"app/services"
)

// maxTicketsPerRequest is Expo's per-request ticket limit.
const maxTicketsPerRequest = 100

// deviceToken pairs a stored token with the user it belongs to, so a rejected
// ticket can be traced back to its row.
type deviceToken struct {
	userID   int64
	token    string
	platform models.PushPlatform
}

type expoTicket struct {
	Status  string `json:"status"`
	Message string `json:"message"`
	Details struct {
		Error string `json:"error"`
	} `json:"details"`
}

type expoResponse struct {
	Data []expoTicket `json:"data"`
}

// Send delivers title and body to every stored push token of the given users.
// Tokens are routed by platform: ios/android go to Expo, web subscriptions to
// web push. Routing matters because Expo rejects a web subscription and the Expo
// path deletes what it rejects, so sending everything to Expo would destroy every
// web subscription on the first reminder. Tokens whose channel is disabled are
// skipped. Send is a no-op when no push channel is enabled or none of the users
// has a token.
func Send(ctx context.Context, userIDs []int64, title, body, url string) error {
	svc := services.From(ctx)
	expoEnabled := svc.ExpoPushEnabled
	webEnabled := svc.WebPushEnabled

	if !expoEnabled && !webEnabled {
		slog.InfoContext(ctx, "push: no push channel is enabled, skipping", "users", len(userIDs))

		return nil
	}

	tokens, err := storedTokens(ctx, userIDs)
	if err != nil {
		return err
	}
	if len(tokens) == 0 {
		return nil
	}

	native, web := splitTokens(tokens)

	if expoEnabled && len(native) > 0 {
		for start := 0; start < len(native); start += maxTicketsPerRequest {
			end := min(start+maxTicketsPerRequest, len(native))

			if err := sendBatch(ctx, svc.ExpoPushURL, native[start:end], title, body, url); err != nil {
				return err
			}
		}
	}

	if webEnabled {
		for _, token := range web {
			var subscription webpush.Subscription
			if err := json.Unmarshal([]byte(token.token), &subscription); err != nil {
				// Registration validates web tokens, so a row that is not a
				// subscription was written another way. Skipping it keeps one
				// bad row from failing every reminder.
				slog.WarnContext(ctx, "push: ignoring a stored web token that is not a subscription",
					"user_id", token.userID)

				continue
			}

			if err := SendWebPush(ctx, subscription, title, body, url); err != nil {
				return err
			}
		}
	}

	return nil
}

// splitTokens separates the Expo device tokens from the web subscriptions.
func splitTokens(tokens []deviceToken) (native []deviceToken, web []deviceToken) {
	for _, token := range tokens {
		if token.platform == models.PlatformWeb {
			web = append(web, token)

			continue
		}

		native = append(native, token)
	}

	return native, web
}

func storedTokens(ctx context.Context, userIDs []int64) ([]deviceToken, error) {
	if len(userIDs) == 0 {
		return nil, nil
	}

	rows, err := model.Query[models.PushToken]().
		WhereIn("user_id", userIDs).
		Get(ctx)
	if err != nil {
		return nil, err
	}

	tokens := make([]deviceToken, 0, len(rows))
	for _, row := range rows {
		tokens = append(tokens, deviceToken{userID: row.UserID, token: row.Token, platform: row.Platform})
	}

	return tokens, nil
}

func sendBatch(ctx context.Context, endpoint string, batch []deviceToken, title, body, url string) error {
	to := make([]string, len(batch))
	for i, token := range batch {
		to[i] = token.token
	}

	res, err := httpclient.JSON(map[string]any{
		"to":    to,
		"title": title,
		"body":  body,
		"data":  map[string]any{"url": url},
	}).Post(ctx, endpoint)
	if err != nil {
		return fmt.Errorf("push: expo request failed: %w", err)
	}
	if res.Failed() {
		return fmt.Errorf("push: expo returned %d: %s", res.Status, res.Text())
	}

	decoded, err := res.JSON[expoResponse]()
	if err != nil {
		return fmt.Errorf("push: decoding expo response: %w", err)
	}

	for i, ticket := range decoded.Data {
		if i >= len(batch) {
			break
		}
		if ticket.Status == "ok" {
			continue
		}

		rejected := batch[i]
		if err := deleteToken(ctx, rejected); err != nil {
			return err
		}

		slog.WarnContext(ctx, "push: expo rejected a device token, deleted it",
			"user_id", rejected.userID,
			"error", ticket.Details.Error,
			"message", ticket.Message,
		)
	}

	return nil
}

func deleteToken(ctx context.Context, target deviceToken) error {
	_, err := model.Query[models.PushToken]().
		WhereEq("user_id", target.userID).
		WhereEq("token", target.token).
		Delete(ctx)

	return err
}
