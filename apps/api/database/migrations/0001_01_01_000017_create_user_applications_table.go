package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createUserApplicationsTable(ctx context.Context) error {
	return schema.Create(ctx, "user_applications", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.ForeignID("scholarship_id").Constrained().CascadeOnDelete()
		table.Enum("status",
			"researching",
			"documents",
			"ready",
			"submitted",
			"interview",
			"accepted",
			"rejected",
			"withdrawn",
		).Default("researching")
		table.Integer("current_step").Nullable()
		table.Text("notes").Nullable()
		table.Timestamp("applied_at").Nullable()
		table.Timestamps()

		table.Unique("user_id", "scholarship_id")
	})
}
