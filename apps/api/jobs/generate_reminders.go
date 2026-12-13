package jobs

import (
	"context"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// reminderOffsets are the default deadline alerts: H-30, H-7, and H-1.
var reminderOffsets = []time.Duration{
	30 * 24 * time.Hour,
	7 * 24 * time.Hour,
	24 * time.Hour,
}

// GenerateReminders creates pending email reminders for upcoming application
// deadlines. The reminders table's unique index keeps the job idempotent.
type GenerateReminders struct{}

func (GenerateReminders) Handle(ctx context.Context) error {
	applications, err := model.Query[models.UserApplication]().Get(ctx)
	if err != nil {
		return err
	}

	now := date.Now(ctx)

	for _, application := range applications {
		scholarship, err := model.Find[models.Scholarship](ctx, application.ScholarshipID)
		if err != nil {
			return err
		}
		if scholarship.DeadlineAt == nil {
			continue
		}

		for _, offset := range reminderOffsets {
			trigger := scholarship.DeadlineAt.Add(-offset)
			if trigger.Before(now) {
				continue
			}

			_, err := db.Table("reminders").InsertOrIgnore(ctx, db.Values{
				"user_application_id": application.ID,
				"trigger_at":          trigger,
				"channel":             string(models.ChannelEmail),
				"status":              string(models.ReminderPending),
				"attempts":            0,
			})
			if err != nil {
				return err
			}
		}
	}

	return nil
}
