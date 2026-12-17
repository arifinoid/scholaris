package migrations

import "go.laravel.com/db"

var All = []db.Migration{
	{Name: "0001_01_01_000000_create_users_table", Run: createUsersTable},
	{Name: "0001_01_01_000001_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000002_create_jobs_table", Run: createJobsTable},
	{Name: "0001_01_01_000010_add_profile_fields_to_users_table", Run: addProfileFieldsToUsersTable},
	{Name: "0001_01_01_000011_create_personal_access_tokens_table", Run: createPersonalAccessTokensTable},
	{Name: "0001_01_01_000012_create_sources_table", Run: createSourcesTable},
	{Name: "0001_01_01_000013_create_scholarships_table", Run: createScholarshipsTable},
	{Name: "0001_01_01_000014_create_document_requirements_table", Run: createDocumentRequirementsTable},
	{Name: "0001_01_01_000015_create_application_steps_table", Run: createApplicationStepsTable},
	{Name: "0001_01_01_000016_create_timeline_events_table", Run: createTimelineEventsTable},
	{Name: "0001_01_01_000017_create_user_applications_table", Run: createUserApplicationsTable},
	{Name: "0001_01_01_000018_create_user_documents_table", Run: createUserDocumentsTable},
	{Name: "0001_01_01_000019_create_notifications_table", Run: createNotificationsTable},
	{Name: "0001_01_01_000020_create_reminders_table", Run: createRemindersTable},
	{Name: "0001_01_01_000021_create_correction_reports_table", Run: createCorrectionReportsTable},
	{Name: "0001_01_01_000022_add_reminder_preferences_to_users_table", Run: addReminderPreferencesToUsersTable},
	{Name: "0001_01_01_000023_create_scrape_runs_table", Run: createScrapeRunsTable},
	{Name: "0001_01_01_000024_create_push_tokens_table", Run: createPushTokensTable},
	{Name: "0001_01_01_000025_add_pending_scrape_run_constraint", Run: addPendingScrapeRunConstraint},
	{Name: "0001_01_01_000026_add_pending_report_constraint", Run: addPendingReportConstraint},
	{Name: "0001_01_01_000027_widen_push_token_for_web_subscriptions", Run: widenPushTokenForWebSubscriptions},
}
