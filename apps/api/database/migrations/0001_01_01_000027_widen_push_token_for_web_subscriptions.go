package migrations

import (
	"context"

	"go.laravel.com/db"
)

// A web push token is a browser PushSubscription serialised as JSON, which runs
// to a few hundred characters (FCM endpoints alone pass 200), so the Expo-sized
// varchar(255) truncates it. Widening to text keeps the stored subscription
// exactly as the browser sent it, which is what webpush.Subscription unmarshals.
// The schema builder has no raw-type support, hence the raw statements.
func widenPushTokenForWebSubscriptions(ctx context.Context) error {
	// The schema builder's Unique creates a constraint-backed index, which
	// DROP INDEX cannot remove; drop the constraint, widen the column, then
	// rebuild the unique index.
	if _, err := db.Exec(ctx, `ALTER TABLE push_tokens DROP CONSTRAINT IF EXISTS push_tokens_user_id_token_unique`); err != nil {
		return err
	}

	if _, err := db.Exec(ctx, `ALTER TABLE push_tokens ALTER COLUMN token TYPE text`); err != nil {
		return err
	}

	_, err := db.Exec(ctx, `CREATE UNIQUE INDEX push_tokens_user_id_token_unique ON push_tokens (user_id, token)`)

	return err
}
