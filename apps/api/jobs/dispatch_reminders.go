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
type DispatchReminders struct{}

func (DispatchReminders) Handle(ctx context.Context) error {
	now := date.Now(ctx)

	ids, err := db.Table("reminders").
		WhereEq("status", string(models.ReminderPending)).
		WhereNull("dispatched_at").
		Where("trigger_at", "<=", now).
		OrderBy("trigger_at").
		Limit(dispatchReminderLimit).
		Pluck[int64](ctx, "id")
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
