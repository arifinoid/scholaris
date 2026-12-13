package models

import "time"

// DocumentRequirement is one document a scholarship applicant must prepare.
type DocumentRequirement struct {
	ID            int64     `json:"id"`
	ScholarshipID int64     `json:"scholarship_id"`
	Name          string    `json:"name"`
	IsRequired    bool      `json:"is_required" db:",default"`
	Description   *string   `json:"description"`
	SortOrder     int       `json:"sort_order" db:",default"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`

	Scholarship *Scholarship `json:"scholarship,omitzero" model:"belongs_to"`
}
