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

// TestStipendiumHungaricumIgnoresUnrelatedDeadlinePosts pins the selection. The
// portal's news feed carries several posts with "deadline" in the title — a
// reminder about uploading a medical certificate, for instance — so the adapter
// must follow the application deadline rather than whichever matching post
// happens to come first. The unrelated post is deliberately placed first and
// carries a later-looking but wrong date.
func TestStipendiumHungaricumIgnoresUnrelatedDeadlinePosts(t *testing.T) {
	page := []byte(`<html><body>
		<a href="/contents/content/19-call-applications---doctoral">Call for Applications - Doctoral</a>
		<div class="ui card"><div class="content">
			<a href="/news/new/108-medical-certificate" class="header">Reminder: Submission deadline for Mandatory Medical Certificate is approaching</a>
			<div class="meta">29 Mar 2023</div>
			<div class="description">The deadline to upload the certificate is 8 May 2023.</div>
		</div></div>
		<div class="ui card"><div class="content">
			<a href="/news/new/142-application-deadline-extended" class="header">Application Deadline Extended to 1 February 2027</a>
			<div class="meta">22 Dec 2026</div>
			<div class="description">The application deadline for the 2027/2028 academic year has been extended to 1 February 2027.</div>
		</div></div>
	</body></html>`)

	items, err := sources.StipendiumHungaricum{}.Parse(page)
	if err != nil {
		t.Fatalf("parse: %v", err)
	}
	if len(items) != 1 {
		t.Fatalf("items = %d, want 1", len(items))
	}

	want := time.Date(2027, time.February, 1, 0, 0, 0, 0, time.UTC)
	if !items[0].DeadlineAt.Equal(want) {
		t.Fatalf("deadline = %s, want the application deadline %s", items[0].DeadlineAt, want)
	}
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
