// Package push delivers notifications through the Expo push service.
package push

import (
	"context"
	"fmt"
	"log/slog"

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
	userID int64
	token  string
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
// Tokens Expo rejects are deleted so they stop being retried. Send is a no-op
// when push is disabled or none of the users has a token.
func Send(ctx context.Context, userIDs []int64, title, body, url string) error {
	svc := services.From(ctx)
	if !svc.ExpoPushEnabled {
		slog.InfoContext(ctx, "push: expo push is disabled, skipping", "users", len(userIDs))

		return nil
	}

	tokens, err := storedTokens(ctx, userIDs)
	if err != nil {
		return err
	}
	if len(tokens) == 0 {
		return nil
	}

	for start := 0; start < len(tokens); start += maxTicketsPerRequest {
		end := min(start+maxTicketsPerRequest, len(tokens))

		if err := sendBatch(ctx, svc.ExpoPushURL, tokens[start:end], title, body, url); err != nil {
			return err
		}
	}

	return nil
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
		tokens = append(tokens, deviceToken{userID: row.UserID, token: row.Token})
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
