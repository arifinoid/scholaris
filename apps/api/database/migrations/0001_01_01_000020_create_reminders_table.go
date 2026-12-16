package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createRemindersTable(ctx context.Context) error {
	return schema.Create(ctx, "reminders", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_application_id").Constrained().CascadeOnDelete()
		table.Timestamp("trigger_at")
		table.Enum("channel", "email", "push", "in_app").Default("email")
		table.Enum("status", "pending", "sent", "failed").Default("pending")
		table.Timestamp("sent_at").Nullable()
		table.Timestamp("dispatched_at").Nullable()
		table.Text("error").Nullable()
		table.Integer("attempts").Default(0)
		table.Timestamps()

		table.Unique("user_application_id", "trigger_at", "channel")
	})
}
