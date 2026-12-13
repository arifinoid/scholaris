package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createSourcesTable(ctx context.Context) error {
	return schema.Create(ctx, "sources", func(table *schema.Blueprint) {
		table.ID()
		table.String("name")
		table.String("url")
		table.String("country")
		table.String("scraper_key").Unique()
		table.Enum("health_status", "unknown", "healthy", "degraded", "down").Default("unknown")
		table.Timestamp("last_scraped_at").Nullable()
		table.Boolean("is_active").Default(true)
		table.Timestamps()

		table.Index("country")
		table.Index("is_active")
	})
}
