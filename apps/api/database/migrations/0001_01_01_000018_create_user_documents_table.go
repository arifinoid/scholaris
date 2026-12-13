package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createUserDocumentsTable(ctx context.Context) error {
	return schema.Create(ctx, "user_documents", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_application_id").Constrained().CascadeOnDelete()
		table.ForeignID("document_id").References("document_requirements").CascadeOnDelete()
		table.Enum("status", "missing", "draft", "ready", "uploaded").Default("missing")
		table.String("file_path").Nullable()
		table.Text("note").Nullable()
		table.Timestamps()

		table.Index("user_application_id")
		table.Index("document_id")
	})
}
