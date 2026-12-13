package jobs

import (
	"context"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"

	"app/models"
)

// SendReminderEmail delivers one reminder by email and records the outcome on
// the reminder row.
type SendReminderEmail struct {
	ReminderID int64
}

func (j SendReminderEmail) Handle(ctx context.Context) error {
	reminder, err := model.Find[models.Reminder](ctx, j.ReminderID)
	if err != nil {
		return err
	}

	application, err := model.Find[models.UserApplication](ctx, reminder.UserApplicationID)
	if err != nil {
		return err
	}

	user, err := model.Find[models.User](ctx, application.UserID)
	if err != nil {
		return err
	}

	sendErr := mail.Send(ctx, mail.Message{
		To: []mail.Address{{
			Name:  user.Name,
			Email: user.Email,
		}},
		Subject: "Scholarship deadline reminder",
		Text:    "This is a reminder about a scholarship application deadline.",
	})

	if sendErr != nil {
		_ = model.Update(ctx, &reminder, db.Values{
			"status":   string(models.ReminderFailed),
			"error":    sendErr.Error(),
			"attempts": reminder.Attempts + 1,
		})

		return sendErr
	}

	return model.Update(ctx, &reminder, db.Values{
		"status":   string(models.ReminderSent),
		"sent_at":  date.Now(ctx).UTC(),
		"attempts": reminder.Attempts + 1,
		"error":    nil,
	})
}
