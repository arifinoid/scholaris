package models

import "time"

// DocumentStatus is the preparation state of one required document.
type DocumentStatus string

const (
	DocumentMissing  DocumentStatus = "missing"
	DocumentDraft    DocumentStatus = "draft"
	DocumentReady    DocumentStatus = "ready"
	DocumentUploaded DocumentStatus = "uploaded"
)

// UserDocument is a user's file for one scholarship document requirement.
type UserDocument struct {
	ID                int64          `json:"id"`
	UserApplicationID int64          `json:"user_application_id"`
	DocumentID        int64          `json:"document_id"`
	Status            DocumentStatus `json:"status" db:",default"`
	FilePath          *string        `json:"file_path"`
	Note              *string        `json:"note"`
	CreatedAt         time.Time      `json:"created_at"`
	UpdatedAt         time.Time      `json:"updated_at"`

	UserApplication     *UserApplication     `json:"user_application,omitzero" model:"belongs_to"`
	DocumentRequirement *DocumentRequirement `json:"document,omitzero" model:"belongs_to,foreign_key=document_id"`
}
