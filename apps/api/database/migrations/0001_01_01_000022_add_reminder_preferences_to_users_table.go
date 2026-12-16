package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addReminderPreferencesToUsersTable(ctx context.Context) error {
	return schema.Alter(ctx, "users", func(table *schema.Blueprint) {
		table.Boolean("reminders_enabled").Default(true)
		table.JSON("reminder_offsets").Default("[720,168,24,0]")
	})
}
