package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createDocumentRequirementsTable(ctx context.Context) error {
	return schema.Create(ctx, "document_requirements", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("scholarship_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Boolean("is_required").Default(true)
		table.Text("description").Nullable()
		table.Integer("sort_order").Default(0)
		table.Timestamps()

		table.Index("scholarship_id")
	})
}
