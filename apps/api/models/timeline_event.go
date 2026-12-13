package models

import "time"

// TimelineEvent is a dated milestone in a scholarship's calendar.
type TimelineEvent struct {
	ID            int64      `json:"id"`
	ScholarshipID int64      `json:"scholarship_id"`
	EventDate     *time.Time `json:"event_date"`
	Label         string     `json:"label"`
	Description   *string    `json:"description"`
	SourceID      *int64     `json:"source_id"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`

	Scholarship *Scholarship `json:"scholarship,omitzero" model:"belongs_to"`
	Source      *Source      `json:"source,omitzero" model:"belongs_to"`
}
