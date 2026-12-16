package sources_test

import (
	"testing"
	"time"

	"app/models"
	"app/scraper/sources"
)

// TestStipendiumHungaricumParsesFixture checks every field of every item parsed
// from the saved apply page.
func TestStipendiumHungaricumParsesFixture(t *testing.T) {
	deadline := time.Date(2027, time.January, 15, 0, 0, 0, 0, time.UTC)

	adapter := sources.StipendiumHungaricum{}
	items := parseFixture(t, adapter)

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "ba-bsc",
			Name:       "Stipendium Hungaricum – BA/BSC",
			Provider:   "Tempus Public Foundation",
			Country:    "Hungary",
			Level:      models.LevelS1,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &deadline,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
		{
			ExternalID: "ma-msc",
			Name:       "Stipendium Hungaricum – MA/MSC",
			Provider:   "Tempus Public Foundation",
			Country:    "Hungary",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &deadline,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
		{
			ExternalID: "doctoral",
			Name:       "Stipendium Hungaricum – DOCTORAL",
			Provider:   "Tempus Public Foundation",
			Country:    "Hungary",
			Level:      models.LevelS3,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &deadline,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
	})
}
