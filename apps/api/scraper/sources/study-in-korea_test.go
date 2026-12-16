package sources_test

import (
	"testing"

	"app/models"
	"app/scraper/sources"
)

// TestStudyInKoreaParsesFixture checks every field of both GKS degree items
// parsed from the saved Study in Korea page.
func TestStudyInKoreaParsesFixture(t *testing.T) {
	adapter := sources.StudyInKorea{}
	items := parseFixture(t, adapter)

	benefits := "Airfare, Korean language training fees, tuition, and monthly allowances"

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "undergraduate-degrees--including-associate-degree",
			Name:       "Global Korea Scholarship – Undergraduate Degrees (including Associate Degree)",
			Provider:   "Global Korea Scholarship (NIED)",
			Country:    "South Korea",
			Level:      models.LevelS1,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
			Benefits:   sources.Ptr(benefits),
		},
		{
			ExternalID: "graduate-degrees--master-s-and-doctoral-degrees",
			Name:       "Global Korea Scholarship – Graduate Degrees (Master's and Doctoral Degrees)",
			Provider:   "Global Korea Scholarship (NIED)",
			Country:    "South Korea",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
			Benefits:   sources.Ptr(benefits),
		},
	})
}
