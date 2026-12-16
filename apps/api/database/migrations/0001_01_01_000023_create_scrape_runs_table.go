package migrations

import (
	"context"

	"go.laravel.com/schema"
)

// createScrapeRunsTable adds the scrape_runs log, the scraper columns on
// scholarships, and the per-source scrape cadence on sources.
func createScrapeRunsTable(ctx context.Context) error {
	if err := schema.Create(ctx, "scrape_runs", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("source_id").Constrained().CascadeOnDelete()
		table.Enum("status", "pending", "running", "success", "failed").Default("pending")
		table.Timestamp("started_at").Nullable()
		table.Timestamp("finished_at").Nullable()
		table.Integer("duration_ms").Default(0)
		table.Integer("fetched_count").Default(0)
		table.Integer("created_count").Default(0)
		table.Integer("updated_count").Default(0)
		table.Integer("skipped_count").Default(0)
		table.Text("error").Nullable()
		table.JSONB("meta").Default("{}")
		table.Timestamps()

		table.Index("source_id", "created_at")
		table.Index("status")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "scholarships", func(table *schema.Blueprint) {
		table.String("external_id").Nullable()
		table.Timestamp("last_scraped_at").Nullable()
		table.Index("source_id", "external_id")
	}); err != nil {
		return err
	}

	return schema.Alter(ctx, "sources", func(table *schema.Blueprint) {
		table.Integer("scrape_interval_minutes").Default(1440)
	})
}
