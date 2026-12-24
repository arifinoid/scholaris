package sources_test

import (
	"strings"
	"testing"
	"time"

	"app/models"
	"app/scraper/sources"
)

// TestEiffelExcellenceParsesFixture checks every field of the item parsed from
// the saved Campus France page, including the application deadline rather than
// the call opening or the results publication.
func TestEiffelExcellenceParsesFixture(t *testing.T) {
	deadline := time.Date(2027, time.January, 6, 0, 0, 0, 0, time.UTC)

	adapter := sources.EiffelExcellence{}
	items := parseFixture(t, adapter)

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "eiffel-excellence",
			Name:       "France Excellence Eiffel Scholarship Programme",
			Provider:   "French Ministry for Europe and Foreign Affairs (Campus France)",
			Country:    "France",
			Level:      models.LevelS2,
			Funding:    models.FundingPartial,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &deadline,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
	})
}

// TestEiffelExcellenceFailsLoudlyWithoutADeadline pins the failure mode: the
// deadline is free text, so a page without a readable application deadline must
// be an error rather than a run that silently writes a nil deadline over a value
// an admin verified. The page still carries the call opening and the results
// publication, which must not be mistaken for the deadline.
func TestEiffelExcellenceFailsLoudlyWithoutADeadline(t *testing.T) {
	page := []byte(`<html><body>
		<h2><strong>2027 Campaign Timeline</strong></h2>
		<ul>
			<li>Opening of the call for applications: <strong>October 2026</strong></li>
			<li>Publication of results: <strong>from the 12th of April, 2027</strong></li>
		</ul>
	</body></html>`)

	_, err := sources.EiffelExcellence{}.Parse(page)
	if err == nil {
		t.Fatal("expected an error when the page publishes no readable application deadline")
	}

	if !strings.Contains(err.Error(), "deadline") {
		t.Fatalf("expected the error to name the missing deadline, got %q", err)
	}
}
