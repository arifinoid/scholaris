package jobs

import (
	"context"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// reminderChannels are the delivery channels every generated reminder is
// created for. Push is added on top, but only for users who registered a device
// token, so a user without the app installed gets no reminders that would be
// delivered into the void.
var reminderChannels = []models.ReminderChannel{
	models.ChannelEmail,
	models.ChannelInApp,
}

// channelsFor extends reminderChannels with push for a user who has a device.
func channelsFor(userID int64, devices map[int64]bool) []models.ReminderChannel {
	if !devices[userID] {
		return reminderChannels
	}

	channels := make([]models.ReminderChannel, 0, len(reminderChannels)+1)
	channels = append(channels, reminderChannels...)

	return append(channels, models.ChannelPush)
}

// GenerateReminders creates pending reminders for the deadlines of every user
// who has reminders enabled. The reminders table's unique index keeps the job
// idempotent.
type GenerateReminders struct{}

func (GenerateReminders) Handle(ctx context.Context) error {
	users, err := model.Query[models.User]().
		WhereEq("reminders_enabled", true).
		Get(ctx)
	if err != nil {
		return err
	}

	enabled := make(map[int64]models.User, len(users))
	for _, user := range users {
		enabled[user.ID] = user
	}

	if len(enabled) == 0 {
		return nil
	}

	devices, err := deviceUsers(ctx, enabled)
	if err != nil {
		return err
	}

	applications, err := model.Query[models.UserApplication]().
		WhereNe("status", string(models.ApplicationWithdrawn)).
		With("scholarship").
		Get(ctx)
	if err != nil {
		return err
	}

	now := date.Now(ctx)

	for _, application := range applications {
		user, ok := enabled[application.UserID]
		if !ok || application.Scholarship == nil || application.Scholarship.DeadlineAt == nil {
			continue
		}

		deadline := *application.Scholarship.DeadlineAt
		for _, offset := range user.ReminderOffsetList() {
			trigger := deadline.Add(-time.Duration(offset) * time.Hour)
			if trigger.Before(now) {
				continue
			}

			for _, channel := range channelsFor(application.UserID, devices) {
				if err := insertReminder(ctx, application.ID, trigger, channel); err != nil {
					return err
				}
			}
		}
	}

	return nil
}

// deviceUsers returns the users who have at least one Expo push token stored.
func deviceUsers(ctx context.Context, enabled map[int64]models.User) (map[int64]bool, error) {
	ids := make([]int64, 0, len(enabled))
	for id := range enabled {
		ids = append(ids, id)
	}

	rows, err := model.Query[models.PushToken]().
		WhereIn("user_id", ids).
		Get(ctx)
	if err != nil {
		return nil, err
	}

	devices := make(map[int64]bool, len(rows))
	for _, row := range rows {
		devices[row.UserID] = true
	}

	return devices, nil
}

func insertReminder(ctx context.Context, applicationID int64, trigger time.Time, channel models.ReminderChannel) error {
	now := date.Now(ctx)

	_, err := db.Table("reminders").InsertOrIgnore(ctx, db.Values{
		"user_application_id": applicationID,
		"trigger_at":          trigger,
		"channel":             string(channel),
		"status":              string(models.ReminderPending),
		"attempts":            0,
		"created_at":          now,
		"updated_at":          now,
	})

	return err
}
