package migrations

import (
	"context"

	"go.laravel.com/db"
)

// The handler's duplicate check is racy, so the database also rejects a second
// pending report for the same user, scholarship and field. The schema builder
// has no partial-index support, hence the raw statements.
func addPendingReportConstraint(ctx context.Context) error {
	// Two reports that passed the handler's pre-check before this index existed
	// would make the index build fail. Keep the newest message the user sent.
	if _, err := db.Exec(ctx, `DELETE FROM correction_reports older USING correction_reports newer WHERE older.status = 'pending' AND newer.status = 'pending' AND older.user_id = newer.user_id AND older.scholarship_id = newer.scholarship_id AND older.field = newer.field AND older.id < newer.id`); err != nil {
		return err
	}

	_, err := db.Exec(ctx, `CREATE UNIQUE INDEX IF NOT EXISTS correction_reports_pending_unique ON correction_reports (user_id, scholarship_id, field) WHERE status = 'pending'`)
	return err
}
