package sources_test

import (
	"strings"
	"testing"
	"time"

	"app/models"
	"app/scraper/sources"
)

// TestManaakiNewZealandParsesFixture checks every field of the single scholarship
// parsed from the saved Manaaki New Zealand page.
func TestManaakiNewZealandParsesFixture(t *testing.T) {
	deadline := time.Date(2027, time.March, 31, 0, 0, 0, 0, time.UTC)

	adapter := sources.ManaakiNewZealand{}
	items := parseFixture(t, adapter)

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "manaaki-tertiary",
			Name:       "Manaaki New Zealand Scholarships",
			Provider:   "New Zealand Government",
			Country:    "New Zealand",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &deadline,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
	})
}

// TestManaakiNewZealandFailsLoudlyWithoutADeadline pins the failure mode: the
// page states the intake dates as free text, so a page that carries no readable
// closing date must be an error rather than a run that silently writes a nil
// deadline over a value an admin verified.
func TestManaakiNewZealandFailsLoudlyWithoutADeadline(t *testing.T) {
	page := []byte(`<html><body>
		<h2>The application portal for the 2027 Manaaki New Zealand Scholarships tertiary intake will open on 1 March 2027.</h2>
	</body></html>`)

	_, err := sources.ManaakiNewZealand{}.Parse(page)
	if err == nil {
		t.Fatal("expected an error when the page publishes no readable closing date")
	}

	if !strings.Contains(err.Error(), "deadline") {
		t.Fatalf("expected the error to name the missing deadline, got %q", err)
	}
}
