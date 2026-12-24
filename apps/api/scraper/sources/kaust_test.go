package sources_test

import (
	"strings"
	"testing"
	"time"

	"app/models"
	"app/scraper/sources"
)

// TestKAUSTParsesFixture checks every field of every item parsed from the saved
// KAUST admissions timeline. The page publishes one admissions table per intake
// section; the item name carries the round and the intake named by the section
// heading above its table.
func TestKAUSTParsesFixture(t *testing.T) {
	round1 := time.Date(2026, time.September, 27, 0, 0, 0, 0, time.UTC)
	round2 := time.Date(2027, time.January, 3, 0, 0, 0, 0, time.UTC)

	adapter := sources.KAUST{}
	items := parseFixture(t, adapter)

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "kaust-round-1",
			Name:       "KAUST Fellowship – Round 1 (Spring 2027)",
			Provider:   "King Abdullah University of Science and Technology (KAUST)",
			Country:    "Saudi Arabia",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &round1,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
		{
			ExternalID: "kaust-round-2",
			Name:       "KAUST Fellowship – Round 2 (Fall 2027)",
			Provider:   "King Abdullah University of Science and Technology (KAUST)",
			Country:    "Saudi Arabia",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &round2,
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
	})
}

// TestKAUSTFailsLoudlyWithoutADeadline pins the failure mode: a deadline row
// whose date cannot be read must be an error rather than a run that silently
// drops the round or writes a nil deadline over a value an admin verified.
func TestKAUSTFailsLoudlyWithoutADeadline(t *testing.T) {
	page := []byte(`<html><body>
		<div class="admissions-container"><h2>Spring 2027 Admission</h2><div class="table-wrapper"><table class="admissions-table"><tbody>
			<tr class="admissions-table__row"><td class="admissions-table__cell">Round 1 application deadline</td><td class="admissions-table__cell">To be announced</td></tr>
		</tbody></table></div></div>
	</body></html>`)

	_, err := sources.KAUST{}.Parse(page)
	if err == nil {
		t.Fatal("expected an error when the page publishes no readable deadline")
	}

	if !strings.Contains(err.Error(), "deadline") {
		t.Fatalf("expected the error to name the missing deadline, got %q", err)
	}
}
