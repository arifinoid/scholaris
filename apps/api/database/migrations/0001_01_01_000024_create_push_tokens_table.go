package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createPushTokensTable(ctx context.Context) error {
	return schema.Create(ctx, "push_tokens", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("token")
		table.Enum("platform", "ios", "android", "web")
		table.Timestamps()

		table.Unique("user_id", "token")
		table.Index("user_id")
	})
}
