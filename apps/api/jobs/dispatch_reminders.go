package jobs

import (
	"context"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/queue"

	"app/models"
)

// dispatchReminderLimit caps how many reminders one run may dispatch.
const dispatchReminderLimit = 100

// DispatchReminders queues a SendReminder job for every due pending reminder.
// Claiming a reminder with dispatched_at keeps a reminder that is already
// waiting on the queue from being dispatched twice.
//
// The preference and status checks are repeated here rather than trusted from
// generation time: a row created before the user opted out or withdrew the
// application is still due, and delivering it would ignore a choice the user
// has already made.
type DispatchReminders struct{}

func (DispatchReminders) Handle(ctx context.Context) error {
	now := date.Now(ctx)

	ids, err := db.Table("reminders").
		Join("user_applications", "reminders.user_application_id", "=", "user_applications.id").
		Join("users", "user_applications.user_id", "=", "users.id").
		WhereEq("reminders.status", string(models.ReminderPending)).
		WhereNull("reminders.dispatched_at").
		Where("reminders.trigger_at", "<=", now).
		WhereEq("users.reminders_enabled", true).
		WhereNe("user_applications.status", string(models.ApplicationWithdrawn)).
		OrderBy("reminders.trigger_at").
		Limit(dispatchReminderLimit).
		Pluck[int64](ctx, "reminders.id")
	if err != nil {
		return err
	}

	for _, id := range ids {
		claimed, err := db.Table("reminders").
			WhereEq("id", id).
			WhereNull("dispatched_at").
			Update(ctx, db.Values{"dispatched_at": now})
		if err != nil {
			return err
		}
		if claimed == 0 {
			continue
		}

		if _, err := queue.Dispatch(ctx, SendReminder{ReminderID: id}); err != nil {
			_, _ = db.Table("reminders").
				WhereEq("id", id).
				Update(ctx, db.Values{"dispatched_at": nil})

			return err
		}
	}

	return nil
}
