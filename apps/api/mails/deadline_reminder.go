// Package mails holds the application's email messages.
package mails

import (
	"fmt"
	"html"
	"time"

	"go.laravel.com/mail"

	"app/models"
)

// DeadlineReminder emails a user about an upcoming application deadline.
type DeadlineReminder struct {
	User        models.User
	Scholarship models.Scholarship
	Application models.UserApplication
}

func (m DeadlineReminder) Build() mail.Message {
	text := ReminderText(m.Scholarship, m.Application)

	return mail.Message{
		To:      []mail.Address{m.User.MailAddress()},
		Subject: fmt.Sprintf("Reminder: %s deadline", m.Scholarship.Name),
		Text:    text,
		HTML:    fmt.Sprintf("<p>%s</p>", html.EscapeString(text)),
	}
}

// ReminderText states the scholarship's deadline and the application's status.
func ReminderText(scholarship models.Scholarship, application models.UserApplication) string {
	return fmt.Sprintf(
		"Your application to %s is %s. The deadline is %s.",
		scholarship.Name,
		application.Status,
		formatDeadline(scholarship.DeadlineAt),
	)
}

// ReminderTitle is the in-app notification title for a reminder.
func ReminderTitle(scholarship models.Scholarship, deadline *time.Time, triggerAt time.Time) string {
	if deadline == nil {
		return "Deadline reminder"
	}

	hours := int(deadline.Sub(triggerAt).Hours() + 0.5)
	switch {
	case hours <= 0:
		return "Deadline today"
	case hours < 24:
		return "Deadline in " + pluralize(hours, "hour")
	default:
		return "Deadline in " + pluralize(hours/24, "day")
	}
}

// ReminderBody is the in-app notification body for a reminder.
func ReminderBody(scholarship models.Scholarship) string {
	return fmt.Sprintf("%s closes on %s.", scholarship.Name, formatDeadline(scholarship.DeadlineAt))
}

func formatDeadline(deadline *time.Time) string {
	if deadline == nil {
		return "an unknown date"
	}

	return deadline.UTC().Format("2 Jan 2006")
}

func pluralize(count int, unit string) string {
	if count == 1 {
		return fmt.Sprintf("%d %s", count, unit)
	}

	return fmt.Sprintf("%d %ss", count, unit)
}
