package models

import (
	"time"

	"go.laravel.com/db"
)

// ScrapeStatus is the state of a single scrape run.
type ScrapeStatus string

const (
	ScrapePending ScrapeStatus = "pending"
	ScrapeRunning ScrapeStatus = "running"
	ScrapeSuccess ScrapeStatus = "success"
	ScrapeFailed  ScrapeStatus = "failed"
)

// ScrapeRunMeta carries per-run facts that do not have a column of their own.
type ScrapeRunMeta struct {
	StaleCount int `json:"stale_count"`
}

// ScrapeRun logs one attempt to fetch and upsert a source's scholarships.
type ScrapeRun struct {
	ID           int64                  `json:"id"`
	SourceID     int64                  `json:"source_id"`
	Status       ScrapeStatus           `json:"status" db:",default"`
	StartedAt    *time.Time             `json:"started_at"`
	FinishedAt   *time.Time             `json:"finished_at"`
	DurationMS   int                    `json:"duration_ms" db:",default"`
	FetchedCount int                    `json:"fetched_count" db:",default"`
	CreatedCount int                    `json:"created_count" db:",default"`
	UpdatedCount int                    `json:"updated_count" db:",default"`
	SkippedCount int                    `json:"skipped_count" db:",default"`
	Error        *string                `json:"error"`
	Meta         db.JSON[ScrapeRunMeta] `json:"meta" db:",default"`
	CreatedAt    time.Time              `json:"created_at"`
	UpdatedAt    time.Time              `json:"updated_at"`

	Source *Source `json:"source,omitzero" model:"belongs_to"`
}
