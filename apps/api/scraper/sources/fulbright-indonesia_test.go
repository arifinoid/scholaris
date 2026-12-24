package sources_test

import (
	"strings"
	"testing"
	"time"

	"app/models"
	"app/scraper/sources"
)

// TestFulbrightIndonesiaParsesFixture checks every field of the single scholarship
// parsed from the saved AMINEF Fulbright page.
func TestFulbrightIndonesiaParsesFixture(t *testing.T) {
	deadline := time.Date(2027, time.February, 15, 0, 0, 0, 0, time.UTC)

	adapter := sources.FulbrightIndonesia{}
	items := parseFixture(t, adapter)

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "fulbright-masters-doctoral",
			Name:       "Fulbright Scholarship for Indonesians (Master's and Doctoral)",
			Provider:   "U.S. Department of State / AMINEF",
			Country:    "United States",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &deadline,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
	})
}

// TestFulbrightIndonesiaFailsLoudlyWithoutADeadline pins the failure mode: the
// page publishes the deadline as a sentence, while the Timeline list repeats a
// shorthand month. A page with no deadline sentence must be an error rather than
// a run that silently writes a nil deadline over a value an admin verified.
func TestFulbrightIndonesiaFailsLoudlyWithoutADeadline(t *testing.T) {
	page := []byte(`<html><body>
		<p><strong>Timeline</strong></p>
		<p>&#8211; Application deadline: <strong>Feb 15</strong></p>
		<p>&#8211; Internal application screening: <strong>March &#8211; May</strong></p>
	</body></html>`)

	_, err := sources.FulbrightIndonesia{}.Parse(page)
	if err == nil {
		t.Fatal("expected an error when the page publishes no readable deadline")
	}

	if !strings.Contains(err.Error(), "deadline") {
		t.Fatalf("expected the error to name the missing deadline, got %q", err)
	}
}
