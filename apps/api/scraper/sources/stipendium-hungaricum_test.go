package sources_test

import (
	"strings"
	"testing"
	"time"

	"app/models"
	"app/scraper/sources"
)

// TestStipendiumHungaricumParsesFixture checks every field of every item parsed
// from the saved portal front page.
func TestStipendiumHungaricumParsesFixture(t *testing.T) {
	deadline := time.Date(2027, time.February, 1, 0, 0, 0, 0, time.UTC)

	adapter := sources.StipendiumHungaricum{}
	items := parseFixture(t, adapter)

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "ba-bsc",
			Name:       "Stipendium Hungaricum – BA/BSc",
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
			Name:       "Stipendium Hungaricum – MA/MSc",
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
			Name:       "Stipendium Hungaricum – Doctoral",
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

// TestStipendiumHungaricumFailsLoudlyWithoutADeadline pins the failure mode: the
// portal publishes the deadline as free text, so a page that carries no readable
// deadline must be an error rather than a run that silently writes a nil
// deadline over a value an admin verified.
func TestStipendiumHungaricumFailsLoudlyWithoutADeadline(t *testing.T) {
	page := []byte(`<html><body>
		<a href="/contents/content/18-call-applications---babsc-mamsc">Call for Applications - BA/BSc, MA/MSc</a>
		<a href="/contents/content/19-call-applications---doctoral">Call for Applications - Doctoral</a>
		<div class="ui card"><div class="content">
			<a href="/news/new/1-application-system-open" class="header">Application system is open</a>
			<div class="meta">15 Dec 2026</div>
		</div></div>
	</body></html>`)

	_, err := sources.StipendiumHungaricum{}.Parse(page)
	if err == nil {
		t.Fatal("expected an error when the portal publishes no readable deadline")
	}

	if !strings.Contains(err.Error(), "deadline") {
		t.Fatalf("expected the error to name the missing deadline, got %q", err)
	}
}
