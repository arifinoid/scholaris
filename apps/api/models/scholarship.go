package models

import "time"

// ScholarshipStatus is the publication status of a scholarship.
type ScholarshipStatus string

const (
	ScholarshipDraft     ScholarshipStatus = "draft"
	ScholarshipOpen      ScholarshipStatus = "open"
	ScholarshipClosed    ScholarshipStatus = "closed"
	ScholarshipAnnounced ScholarshipStatus = "announced"
)

// Level is the education level a scholarship targets.
type Level string

const (
	LevelS1 Level = "s1"
	LevelS2 Level = "s2"
	LevelS3 Level = "s3"
)

// Funding says how much of the study a scholarship covers.
type Funding string

const (
	FundingFully   Funding = "fully"
	FundingPartial Funding = "partial"
	FundingUnknown Funding = "unknown"
)

// Scholarship is a single funded study opportunity.
type Scholarship struct {
	ID                 int64             `json:"id"`
	Slug               string            `json:"slug"`
	Name               string            `json:"name"`
	Provider           string            `json:"provider"`
	Country            string            `json:"country"`
	Level              Level             `json:"level" db:",default"`
	Funding            Funding           `json:"funding" db:",default"`
	Status             ScholarshipStatus `json:"status" db:",default"`
	DeadlineAt         *time.Time        `json:"deadline_at"`
	AnnouncedAt        *time.Time        `json:"announced_at"`
	Duration           *string           `json:"duration"`
	Language           *string           `json:"language"`
	EligibilitySummary *string           `json:"eligibility_summary"`
	Benefits           *string           `json:"benefits"`
	URL                *string           `json:"url"`
	ExternalID         *string           `json:"external_id"`
	SourceID           *int64            `json:"source_id"`
	CreatedBy          *int64            `json:"created_by"`
	VerifiedAt         *time.Time        `json:"verified_at"`
	StaleFlag          bool              `json:"stale_flag" db:",default"`
	LastScrapedAt      *time.Time        `json:"last_scraped_at"`
	// SearchVector is a PostgreSQL generated tsvector maintained by the
	// migration. It is not written through the ORM.
	SearchVector string    `json:"-" db:"-"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`

	Source *Source `json:"source,omitzero" model:"belongs_to"`

	Documents []DocumentRequirement `json:"documents,omitzero" model:"has_many"`
	Steps     []ApplicationStep     `json:"steps,omitzero" model:"has_many"`
	Timeline  []TimelineEvent       `json:"timeline,omitzero" model:"has_many"`
}
