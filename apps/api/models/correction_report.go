package models

import "time"

// CorrectionStatus is the moderation state of a correction report.
type CorrectionStatus string

const (
	CorrectionPending  CorrectionStatus = "pending"
	CorrectionApproved CorrectionStatus = "approved"
	CorrectionRejected CorrectionStatus = "rejected"
)

// CorrectionReport is user-submitted feedback about a scholarship field.
type CorrectionReport struct {
	ID            int64            `json:"id"`
	UserID        int64            `json:"user_id"`
	ScholarshipID int64            `json:"scholarship_id"`
	Field         string           `json:"field"`
	Message       string           `json:"message"`
	Status        CorrectionStatus `json:"status" db:",default"`
	ReviewedBy    *int64           `json:"reviewed_by"`
	CreatedAt     time.Time        `json:"created_at"`
	UpdatedAt     time.Time        `json:"updated_at"`

	User        *User        `json:"user,omitzero" model:"belongs_to"`
	Scholarship *Scholarship `json:"scholarship,omitzero" model:"belongs_to"`
	Reviewer    *User        `json:"reviewer,omitzero" model:"belongs_to,foreign_key=reviewed_by"`
}
