package models

import "time"

// HealthStatus describes how the last scrape of a Source went.
type HealthStatus string

const (
	HealthUnknown  HealthStatus = "unknown"
	HealthHealthy  HealthStatus = "healthy"
	HealthDegraded HealthStatus = "degraded"
	HealthDown     HealthStatus = "down"
)

// Source is a site or feed the scraper reads scholarships from.
type Source struct {
	ID                    int64        `json:"id"`
	Name                  string       `json:"name"`
	URL                   string       `json:"url"`
	Country               string       `json:"country"`
	ScraperKey            string       `json:"scraper_key"`
	HealthStatus          HealthStatus `json:"health_status" db:",default"`
	LastScrapedAt         *time.Time   `json:"last_scraped_at"`
	ScrapeIntervalMinutes int          `json:"scrape_interval_minutes" db:",default"`
	IsActive              bool         `json:"is_active" db:",default"`
	CreatedAt             time.Time    `json:"created_at"`
	UpdatedAt             time.Time    `json:"updated_at"`
}
