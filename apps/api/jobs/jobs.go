package jobs

// All lists the application's queue jobs.
var All = []any{
	GenerateReminders{},
	SendReminderEmail{},
}
