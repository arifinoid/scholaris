package jobs

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/queue"

	"app/mails"
	"app/models"
	"app/push"
	"app/services"
)

// maxReminderAttempts is how many delivery attempts a reminder gets before it
// is marked failed.
const maxReminderAttempts = 3

// SendReminder delivers one reminder over its channel and records the outcome.
type SendReminder struct {
	ReminderID int64
}

// JobOptions keeps the queue's retry budget in step with maxReminderAttempts.
// The job releases itself after each failed delivery, and the worker abandons a
// job once its reserved attempt count passes Options.Tries; the zero value of
// Tries is 1, which would discard the second release and strand the reminder
// after a single transient mail or push failure.
func (j SendReminder) JobOptions() queue.Options {
	return queue.Options{Tries: maxReminderAttempts}
}

func (j SendReminder) Handle(ctx context.Context) error {
	reminder, err := model.Find[models.Reminder](ctx, j.ReminderID)
	if err != nil {
		return err
	}

	// DispatchReminders claims a row before queueing it and rolls the claim back
	// when queueing fails, so the same reminder can reach the queue twice.
	// Re-delivering would email the user twice, so a reminder that already
	// reached its user is left alone.
	if reminder.Status == models.ReminderSent {
		return nil
	}

	application, err := model.Find[models.UserApplication](ctx, reminder.UserApplicationID)
	if err != nil {
		return err
	}

	user, err := model.Find[models.User](ctx, application.UserID)
	if err != nil {
		return err
	}

	scholarship, err := model.Find[models.Scholarship](ctx, application.ScholarshipID)
	if err != nil {
		return err
	}

	sendErr := deliverReminder(ctx, &reminder, &application, &user, &scholarship)
	attempt := reminder.Attempts + 1

	if sendErr != nil {
		values := db.Values{
			"attempts": attempt,
			"error":    sendErr.Error(),
		}
		if attempt >= maxReminderAttempts {
			values["status"] = string(models.ReminderFailed)
		}

		if err := model.Update(ctx, &reminder, values); err != nil {
			return err
		}

		if attempt >= maxReminderAttempts {
			return sendErr
		}

		return queue.Release(time.Duration(attempt) * time.Minute)
	}

	return model.Update(ctx, &reminder, db.Values{
		"status":   string(models.ReminderSent),
		"sent_at":  date.Now(ctx).UTC(),
		"attempts": attempt,
		"error":    nil,
	})
}

func deliverReminder(ctx context.Context, reminder *models.Reminder, application *models.UserApplication, user *models.User, scholarship *models.Scholarship) error {
	title := mails.ReminderTitle(*scholarship, scholarship.DeadlineAt, reminder.TriggerAt)
	body := mails.ReminderBody(*scholarship)

	switch reminder.Channel {
	case models.ChannelEmail:
		return mail.Send(ctx, mails.DeadlineReminder{
			User:        *user,
			Scholarship: *scholarship,
			Application: *application,
		})
	case models.ChannelInApp:
		return createInAppNotification(ctx, user, title, body)
	case models.ChannelPush:
		// When no push channel is available (local development, tests, or a
		// missing configuration) fall back to an in-app notification so the
		// reminder is not silently lost. Web push counts as a channel: a user
		// whose only token is a browser subscription must still be reached when
		// Expo is disabled.
		svc := services.From(ctx)
		if !svc.ExpoPushEnabled && !svc.WebPushEnabled {
			return createInAppNotification(ctx, user, title, body)
		}

		return push.Send(ctx, []int64{user.ID}, title, body, reminderURL(application))
	default:
		return fmt.Errorf("reminders: unsupported channel %q", reminder.Channel)
	}
}

func createInAppNotification(ctx context.Context, user *models.User, title, body string) error {
	return model.Create(ctx, &models.Notification{
		UserID: user.ID,
		Kind:   string(models.NotificationDeadline),
		Title:  title,
		Body:   body,
	})
}

// reminderURL is the deep link the push notification opens.
func reminderURL(application *models.UserApplication) string {
	return fmt.Sprintf("/applications/%d", application.ID)
}
