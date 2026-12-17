package jobs

import (
	"context"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/services"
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
// Push is left out entirely when no push channel is enabled, because the push
// channel falls back to an in-app notification and would otherwise post the
// same notification twice.
func channelsFor(userID int64, devices map[int64]bool, pushEnabled bool) []models.ReminderChannel {
	if !devices[userID] || !pushEnabled {
		return reminderChannels
	}

	channels := make([]models.ReminderChannel, 0, len(reminderChannels)+1)
	channels = append(channels, reminderChannels...)

	return append(channels, models.ChannelPush)
}

// GenerateReminders creates pending reminders for the deadlines of every user
// who has reminders enabled. The reminders table's unique index keeps the job
// idempotent, and each run also drops pending rows that no longer match the
// user's offsets or the scholarship's deadline.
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
	svc := services.From(ctx)
	pushEnabled := svc.ExpoPushEnabled || svc.WebPushEnabled

	for _, application := range applications {
		user, ok := enabled[application.UserID]
		if !ok || application.Scholarship == nil || application.Scholarship.DeadlineAt == nil {
			continue
		}

		deadline := *application.Scholarship.DeadlineAt
		triggers := make([]time.Time, 0, len(user.ReminderOffsetList()))
		for _, offset := range user.ReminderOffsetList() {
			triggers = append(triggers, deadline.Add(-time.Duration(offset)*time.Hour))
		}

		if err := dropSupersededReminders(ctx, application.ID, triggers); err != nil {
			return err
		}

		channels := channelsFor(application.UserID, devices, pushEnabled)
		for _, trigger := range triggers {
			if trigger.Before(now) {
				continue
			}

			for _, channel := range channels {
				if err := insertReminder(ctx, application.ID, trigger, channel); err != nil {
					return err
				}
			}
		}
	}

	return nil
}

// dropSupersededReminders removes pending reminders that no longer match the
// user's offsets or the scholarship's deadline, so a corrected deadline or a
// changed preference does not leave rows firing at the old times. Rows that
// were already dispatched are left alone: the job they are waiting on must not
// be retracted. An empty trigger list drops everything still pending, which is
// what a user with no offsets wants.
func dropSupersededReminders(ctx context.Context, applicationID int64, triggers []time.Time) error {
	_, err := db.Table("reminders").
		WhereEq("user_application_id", applicationID).
		WhereEq("status", string(models.ReminderPending)).
		WhereNull("dispatched_at").
		WhereNotIn("trigger_at", triggers).
		Delete(ctx)

	return err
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
