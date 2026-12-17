package migrations

import (
	"context"

	"go.laravel.com/db"
)

// A source can only have one pending scrape run, so triggering a run twice is
// idempotent and two concurrent calls cannot queue two scrapes for one source.
// The schema builder has no partial-index support, hence the raw statements.
func addPendingScrapeRunConstraint(ctx context.Context) error {
	// An install that raced before this index existed can hold several pending
	// runs for one source, which would make the index build fail. Keep the newest
	// — the row scraper.adoptRun picks — and drop the rest.
	if _, err := db.Exec(ctx, `DELETE FROM scrape_runs older USING scrape_runs newer WHERE older.status = 'pending' AND newer.status = 'pending' AND older.source_id = newer.source_id AND older.id < newer.id`); err != nil {
		return err
	}

	_, err := db.Exec(ctx, `CREATE UNIQUE INDEX IF NOT EXISTS scrape_runs_pending_source_unique ON scrape_runs (source_id) WHERE status = 'pending'`)
	return err
}
