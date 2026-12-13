package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createApplicationStepsTable(ctx context.Context) error {
	return schema.Create(ctx, "application_steps", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("scholarship_id").Constrained().CascadeOnDelete()
		table.Integer("order").Default(0)
		table.String("title")
		table.Text("description").Nullable()
		table.Integer("offset_days").Default(0)
		table.Timestamps()

		table.Index("scholarship_id")
	})
}
