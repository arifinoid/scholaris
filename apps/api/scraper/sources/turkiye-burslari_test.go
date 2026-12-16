package sources_test

import (
	"testing"

	"app/models"
	"app/scraper/sources"
)

// TestTurkiyeBurslariParsesFixture checks every field of the five programmes
// parsed from the saved full-time programmes page.
func TestTurkiyeBurslariParsesFixture(t *testing.T) {
	adapter := sources.TurkiyeBurslari{}
	items := parseFixture(t, adapter)

	benefits := "University and Department Placement; Monthly Stipend Undergraduate : 6.500 TL, Master’s: 9.500 TL, PhD: 13.000 TL; Tuition Fee; Turkish Language Course (1 Year); Accommodation; Health Insurance; Once-off Flight Ticket (At the beginning of education and when graduating)"

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "associate-degree-scholarship-programs",
			Name:       "Associate Degree Scholarship Programs",
			Provider:   "Türkiye Scholarships",
			Country:    "Türkiye",
			Level:      models.LevelS1,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
			Benefits:   sources.Ptr(benefits),
		},
		{
			ExternalID: "bachelor-s-scholarship-program",
			Name:       "Bachelor’s Scholarship Program",
			Provider:   "Türkiye Scholarships",
			Country:    "Türkiye",
			Level:      models.LevelS1,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
			Benefits:   sources.Ptr(benefits),
		},
		{
			ExternalID: "graduate-scholarship-program",
			Name:       "Graduate Scholarship Program",
			Provider:   "Türkiye Scholarships",
			Country:    "Türkiye",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
			Benefits:   sources.Ptr(benefits),
		},
		{
			ExternalID: "art-scholarship-program",
			Name:       "Art Scholarship Program",
			Provider:   "Türkiye Scholarships",
			Country:    "Türkiye",
			Level:      models.LevelS1,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
			Benefits:   sources.Ptr(benefits),
		},
		{
			ExternalID: "merit-scholarship-program",
			Name:       "Merit Scholarship Program",
			Provider:   "Türkiye Scholarships",
			Country:    "Türkiye",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
			Benefits:   sources.Ptr(benefits),
		},
	})
}
