package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createTimelineEventsTable(ctx context.Context) error {
	return schema.Create(ctx, "timeline_events", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("scholarship_id").Constrained().CascadeOnDelete()
		table.Date("event_date").Nullable()
		table.String("label")
		table.Text("description").Nullable()
		table.ForeignID("source_id").Nullable().Constrained().NullOnDelete()
		table.Timestamps()

		table.Index("scholarship_id")
	})
}
