package migrations

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

func createScholarshipsTable(ctx context.Context) error {
	if err := schema.Create(ctx, "scholarships", func(table *schema.Blueprint) {
		table.ID()
		table.String("slug").Unique()
		table.String("name")
		table.String("provider")
		table.String("country")
		table.Enum("level", "s1", "s2", "s3").Default("s1")
		table.Enum("funding", "fully", "partial", "unknown").Default("unknown")
		table.Enum("status", "draft", "open", "closed", "announced").Default("draft")
		table.Timestamp("deadline_at").Nullable()
		table.Timestamp("announced_at").Nullable()
		table.String("duration").Nullable()
		table.String("language").Nullable()
		table.Text("eligibility_summary").Nullable()
		table.Text("benefits").Nullable()
		table.String("url").Nullable()
		table.ForeignID("source_id").Nullable().Constrained().NullOnDelete()
		table.ForeignID("created_by").Nullable().References("users").NullOnDelete()
		table.Timestamp("verified_at").Nullable()
		table.Boolean("stale_flag").Default(false)
		table.Timestamps()

		table.Index("country")
		table.Index("level")
		table.Index("status")
		table.Index("deadline_at")
	}); err != nil {
		return err
	}

	// search_vector is a PostgreSQL generated column, which the schema builder
	// cannot express yet. It powers the `q` filter with a GIN index.
	if _, err := db.Exec(ctx, `ALTER TABLE scholarships ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
		to_tsvector('english', coalesce(name, '') || ' ' || coalesce(provider, '') || ' ' || coalesce(country, '') || ' ' || coalesce(eligibility_summary, ''))
	) STORED`); err != nil {
		return err
	}

	_, err := db.Exec(ctx, `CREATE INDEX scholarships_search_vector_index ON scholarships USING gin (search_vector)`)

	return err
}
