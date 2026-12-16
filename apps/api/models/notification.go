package models

import "time"

// NotificationKind is the kind of an in-app notification.
type NotificationKind string

const (
	NotificationDeadline NotificationKind = "deadline"
	NotificationScraper  NotificationKind = "scraper"
	NotificationReport   NotificationKind = "report"
)

// Notification is an in-app message shown to a user.
type Notification struct {
	ID        int64      `json:"id"`
	UserID    int64      `json:"user_id"`
	Kind      string     `json:"kind"`
	Title     string     `json:"title"`
	Body      string     `json:"body"`
	ReadAt    *time.Time `json:"read_at"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`

	User *User `json:"user,omitzero" model:"belongs_to"`
}
