package models

import "time"

// ReminderChannel is how a reminder is delivered.
type ReminderChannel string

const (
	ChannelEmail ReminderChannel = "email"
	ChannelPush  ReminderChannel = "push"
	ChannelInApp ReminderChannel = "in_app"
)

// ReminderStatus is the delivery state of a reminder.
type ReminderStatus string

const (
	ReminderPending ReminderStatus = "pending"
	ReminderSent    ReminderStatus = "sent"
	ReminderFailed  ReminderStatus = "failed"
)

// Reminder is a scheduled deadline alert for a user's application.
type Reminder struct {
	ID                int64           `json:"id"`
	UserApplicationID int64           `json:"user_application_id"`
	TriggerAt         time.Time       `json:"trigger_at"`
	Channel           ReminderChannel `json:"channel" db:",default"`
	Status            ReminderStatus  `json:"status" db:",default"`
	SentAt            *time.Time      `json:"sent_at"`
	DispatchedAt      *time.Time      `json:"dispatched_at"`
	Error             *string         `json:"error"`
	Attempts          int             `json:"attempts" db:",default"`
	CreatedAt         time.Time       `json:"created_at"`
	UpdatedAt         time.Time       `json:"updated_at"`

	UserApplication *UserApplication `json:"user_application,omitzero" model:"belongs_to"`
}
