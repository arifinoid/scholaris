package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addProfileFieldsToUsersTable(ctx context.Context) error {
	return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
		table.String("google_id").Nullable().Unique()
		table.String("locale").Default("id")
		table.Enum("role", "user", "admin").Default("user")
	})
}
