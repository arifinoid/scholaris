package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createCorrectionReportsTable(ctx context.Context) error {
	return schema.Create(ctx, "correction_reports", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.ForeignID("scholarship_id").Constrained().CascadeOnDelete()
		table.String("field")
		table.Text("message")
		table.Enum("status", "pending", "approved", "rejected").Default("pending")
		table.ForeignID("reviewed_by").Nullable().References("users").NullOnDelete()
		table.Timestamps()

		table.Index("scholarship_id")
		table.Index("status")
	})
}
