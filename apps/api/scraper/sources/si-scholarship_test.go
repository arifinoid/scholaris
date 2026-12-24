package sources_test

import (
	"strings"
	"testing"
	"time"

	"app/models"
	"app/scraper/sources"
)

// TestSIScholarshipParsesFixture checks every field of the item parsed from the
// saved Swedish Institute Scholarships for Global Professionals page. The
// deadline is the final day of the published application window.
func TestSIScholarshipParsesFixture(t *testing.T) {
	deadline := time.Date(2027, time.February, 24, 0, 0, 0, 0, time.UTC)

	adapter := sources.SIScholarship{}
	items := parseFixture(t, adapter)

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "sisgp",
			Name:       "Swedish Institute Scholarships for Global Professionals (SISGP)",
			Provider:   "Swedish Institute",
			Country:    "Sweden",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &deadline,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
	})
}

// TestSIScholarshipFailsLoudlyWithoutADeadline pins the failure mode: the page
// publishes the application window as free text, so a page that carries no
// readable window must be an error rather than a run that silently writes a nil
// deadline over a value an admin verified.
func TestSIScholarshipFailsLoudlyWithoutADeadline(t *testing.T) {
	page := []byte(`<html><body>
		<li>Application portal for the SI Scholarships is open for two weeks. Please note that the application portal closes at 14:59 CET on the final day.</li>
		<p>Submit your SI Scholarship application here. The application portal closes at 14:59 CET on the final day.</p>
	</body></html>`)

	_, err := sources.SIScholarship{}.Parse(page)
	if err == nil {
		t.Fatal("expected an error when the page publishes no readable deadline")
	}

	if !strings.Contains(err.Error(), "deadline") {
		t.Fatalf("expected the error to name the missing deadline, got %q", err)
	}
}
