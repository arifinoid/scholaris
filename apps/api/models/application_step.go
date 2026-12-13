package models

import "time"

// ApplicationStep is one step in a scholarship's application process.
type ApplicationStep struct {
	ID            int64     `json:"id"`
	ScholarshipID int64     `json:"scholarship_id"`
	Order         int       `json:"order" db:",default"`
	Title         string    `json:"title"`
	Description   *string   `json:"description"`
	OffsetDays    int       `json:"offset_days" db:",default"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`

	Scholarship *Scholarship `json:"scholarship,omitzero" model:"belongs_to"`
}
