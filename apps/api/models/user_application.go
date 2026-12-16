package models

import "time"

// ApplicationStatus tracks where the user is in their application.
type ApplicationStatus string

const (
	ApplicationResearching ApplicationStatus = "researching"
	ApplicationDocuments   ApplicationStatus = "documents"
	ApplicationReady       ApplicationStatus = "ready"
	ApplicationSubmitted   ApplicationStatus = "submitted"
	ApplicationInterview   ApplicationStatus = "interview"
	ApplicationAccepted    ApplicationStatus = "accepted"
	ApplicationRejected    ApplicationStatus = "rejected"
	ApplicationWithdrawn   ApplicationStatus = "withdrawn"
)

// UserApplication is a user's saved application to one scholarship.
type UserApplication struct {
	ID            int64             `json:"id"`
	UserID        int64             `json:"user_id"`
	ScholarshipID int64             `json:"scholarship_id"`
	Status        ApplicationStatus `json:"status" db:",default"`
	CurrentStep   *int              `json:"current_step"`
	Notes         *string           `json:"notes"`
	AppliedAt     *time.Time        `json:"applied_at"`
	CreatedAt     time.Time         `json:"created_at"`
	UpdatedAt     time.Time         `json:"updated_at"`

	User        *User        `json:"user,omitzero" model:"belongs_to"`
	Scholarship *Scholarship `json:"scholarship,omitzero" model:"belongs_to"`

	// UserDocuments is the checklist seeded from the scholarship's document
	// requirements. It is never serialized directly.
	UserDocuments []UserDocument `json:"-" model:"has_many"`
}
