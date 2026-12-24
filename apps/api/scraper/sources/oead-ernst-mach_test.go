package sources_test

import (
	"strings"
	"testing"
	"time"

	"app/models"
	"app/scraper/sources"
)

// TestOeadErnstMachParsesFixture checks every field of all four grants parsed
// from the saved OeAD page. The closing dates carry no year, so they are
// resolved against a pinned reference date.
func TestOeadErnstMachParsesFixture(t *testing.T) {
	now := time.Date(2026, time.December, 23, 12, 0, 0, 0, time.UTC)

	adapter := sources.OeadErnstMach{}
	items, err := adapter.ParseAt(fixture(t, adapter.Key()), now)
	if err != nil {
		t.Fatalf("parse %s fixture: %v", adapter.Key(), err)
	}

	at := func(year int, month time.Month, day int) *time.Time {
		deadline := time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
		return &deadline
	}

	assertItems(t, items, []sources.Item{
		{
			ExternalID: "worldwide",
			Name:       "Ernst Mach Grant - worldwide",
			Provider:   "OeAD — Austrian Agency for Education and Internationalisation",
			Country:    "Austria",
			Level:      models.LevelS2,
			Funding:    models.FundingPartial,
			Status:     models.ScholarshipOpen,
			DeadlineAt: at(2027, time.December, 1),
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
		{
			ExternalID: "fachhochschule",
			Name:       "Ernst Mach Grant for studying at an Austrian University of Applied Sciences (Fachhochschule)",
			Provider:   "OeAD — Austrian Agency for Education and Internationalisation",
			Country:    "Austria",
			Level:      models.LevelS1,
			Funding:    models.FundingPartial,
			Status:     models.ScholarshipOpen,
			DeadlineAt: at(2027, time.February, 1),
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
		{
			ExternalID: "follow-up",
			Name:       "Ernst Mach Follow-Up Grant",
			Provider:   "OeAD — Austrian Agency for Education and Internationalisation",
			Country:    "Austria",
			Level:      models.LevelS3,
			Funding:    models.FundingPartial,
			Status:     models.ScholarshipOpen,
			DeadlineAt: at(2027, time.February, 1),
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
		{
			ExternalID: "asea-uninet",
			Name:       "Ernst Mach Grant - ASEA-UNINET",
			Provider:   "OeAD — Austrian Agency for Education and Internationalisation",
			Country:    "Austria",
			Level:      models.LevelS2,
			Funding:    models.FundingPartial,
			Status:     models.ScholarshipOpen,
			DeadlineAt: at(2027, time.March, 1),
			URL:        adapter.BaseURL(),
			Language:   sources.Ptr("English"),
		},
	})
}

// TestOeadErnstMachResolvesYearlessDeadlinesAgainstNow pins the rollover rule:
// a closing day+month resolves to the next occurrence whose calendar date is not
// before the reference date. The second case proves dates earlier in the year
// roll over while later ones stay in the same year.
func TestOeadErnstMachResolvesYearlessDeadlinesAgainstNow(t *testing.T) {
	at := func(year int, month time.Month, day int) time.Time {
		return time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
	}

	tests := []struct {
		name string
		now  time.Time
		want []time.Time
	}{
		{
			name: "late december rolls every date forward",
			now:  time.Date(2026, time.December, 23, 12, 0, 0, 0, time.UTC),
			want: []time.Time{
				at(2027, time.December, 1),
				at(2027, time.February, 1),
				at(2027, time.February, 1),
				at(2027, time.March, 1),
			},
		},
		{
			name: "mid february rolls only the passed dates forward",
			now:  time.Date(2027, time.February, 15, 12, 0, 0, 0, time.UTC),
			want: []time.Time{
				at(2027, time.December, 1),
				at(2028, time.February, 1),
				at(2028, time.February, 1),
				at(2027, time.March, 1),
			},
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			items, err := sources.OeadErnstMach{}.ParseAt(fixture(t, "oead-ernst-mach"), test.now)
			if err != nil {
				t.Fatalf("parse: %v", err)
			}
			if len(items) != len(test.want) {
				t.Fatalf("expected %d items, got %d", len(test.want), len(items))
			}

			for i, want := range test.want {
				if !items[i].DeadlineAt.Equal(want) {
					t.Errorf("item %d deadline = %s, want %s", i, items[i].DeadlineAt, want)
				}
			}
		})
	}
}

// TestOeadErnstMachKeepsAnUnrecognisedGrant pins the fallback: a grant heading
// the adapter does not know is still published under a slug of its heading,
// rather than being dropped — the provider adds grants, and a silent skip would
// hide one from every applicant.
func TestOeadErnstMachKeepsAnUnrecognisedGrant(t *testing.T) {
	page := []byte(`<html><body>
		<h2 class="headline  fst--h2">Ernst Mach Grant - worldwide</h2>
		<div class="text__bodytext fst--base-l bodytext color--bodytext lc-mb-0">
			<p><strong>Closing date for applications:</strong> 1st March</p>
		</div>
		<h2 class="headline  fst--h2">Ernst Mach Grant - some future scheme</h2>
		<div class="text__bodytext fst--base-l bodytext color--bodytext lc-mb-0">
			<p><strong>Closing date for applications:</strong> 1st April</p>
		</div>
	</body></html>`)

	now := time.Date(2026, time.December, 23, 12, 0, 0, 0, time.UTC)

	items, err := sources.OeadErnstMach{}.ParseAt(page, now)
	if err != nil {
		t.Fatalf("parse: %v", err)
	}
	if len(items) != 2 {
		t.Fatalf("expected 2 items, got %d", len(items))
	}
	if items[1].ExternalID != "ernst-mach-grant---some-future-scheme" {
		t.Errorf("unrecognised grant ExternalID = %q, want a slug of its heading", items[1].ExternalID)
	}
}

// TestOeadErnstMachFailsLoudlyWithoutADeadline pins the failure mode: a page
// whose grants carry no readable closing date must be an error rather than a run
// that silently writes nil deadlines. The Archive heading is present to prove it
// is skipped.
func TestOeadErnstMachFailsLoudlyWithoutADeadline(t *testing.T) {
	page := []byte(`<html><body>
		<h2 class="headline  fst--h2">Ernst Mach Grant - worldwide</h2>
		<div class="text__bodytext fst--base-l bodytext color--bodytext lc-mb-0">
			<p><strong>Closing date for applications:</strong> to be announced</p>
		</div>
		<h2 class="headline  accordion__headline fst--h2">Archive: Ernst Mach Grant</h2>
	</body></html>`)

	now := time.Date(2026, time.December, 23, 12, 0, 0, 0, time.UTC)

	_, err := sources.OeadErnstMach{}.ParseAt(page, now)
	if err == nil {
		t.Fatal("expected an error when no grant carries a readable closing date")
	}

	if !strings.Contains(err.Error(), "deadline") {
		t.Fatalf("expected the error to name the missing deadline, got %q", err)
	}
}
