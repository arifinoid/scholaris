package scraper_test

import (
	"context"
	"os"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/httpclienttest"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"
	"go.laravel.com/queuetest"

	"app/database/factories"
	"app/jobs"
	"app/models"
	"app/scraper"
	"app/tests"
)

const stipendiumURL = "https://apply.stipendiumhungaricum.hu/"

// stubStipendium serves the saved Stipendium Hungaricum fixture.
func stubStipendium(t *testing.T, client *laraveltest.Client, answer httpclienttest.Answer) {
	t.Helper()

	httpclienttest.New(client).
		Respond(stipendiumURL, answer).
		PreventStrayRequests()
}

func stipendiumFixture(t *testing.T) string {
	t.Helper()

	raw, err := os.ReadFile("sources/testdata/stipendium-hungaricum.html")
	if err != nil {
		t.Fatalf("read Stipendium Hungaricum fixture: %v", err)
	}

	return string(raw)
}

func createSource(t *testing.T, ctx context.Context, key string) models.Source {
	t.Helper()

	source := models.Source{
		Name:         key,
		URL:          stipendiumURL,
		Country:      "Testland",
		ScraperKey:   key,
		HealthStatus: models.HealthUnknown,
		IsActive:     true,
	}
	if err := model.Create(ctx, &source); err != nil {
		t.Fatalf("create source: %v", err)
	}

	return source
}

func reloadSource(t *testing.T, ctx context.Context, id int64) models.Source {
	t.Helper()

	source, err := model.Find[models.Source](ctx, id)
	if err != nil {
		t.Fatalf("reload source: %v", err)
	}

	return source
}

func scholarshipsOf(t *testing.T, ctx context.Context, sourceID int64) []models.Scholarship {
	t.Helper()

	rows, err := model.Query[models.Scholarship]().
		WhereEq("source_id", sourceID).
		OrderBy("id").
		Get(ctx)
	if err != nil {
		t.Fatalf("list scholarships: %v", err)
	}

	return rows
}

func createScholarshipRow(t *testing.T, ctx context.Context, sourceID int64, slug string, lastScraped *time.Time) models.Scholarship {
	t.Helper()

	row := models.Scholarship{
		Slug:          slug,
		Name:          slug,
		Provider:      "Test Provider",
		Country:       "Testland",
		Level:         models.LevelS1,
		Funding:       models.FundingFully,
		Status:        models.ScholarshipDraft,
		SourceID:      &sourceID,
		LastScrapedAt: lastScraped,
	}
	if err := model.Create(ctx, &row); err != nil {
		t.Fatalf("create scholarship row: %v", err)
	}

	return row
}

func scraperAdmins(t *testing.T, client *laraveltest.Client, count int) []models.User {
	t.Helper()

	admins := make([]models.User, 0, count)
	for range count {
		admins = append(admins, client.Create(factories.User, func(u *models.User) {
			u.Role = models.RoleAdmin
		}))
	}

	return admins
}

// TestRunCreatesUpdatesSkipsAndProtectsVerifiedRows walks one source through
// repeated runs: the first creates, the second skips, a changed row updates, and
// a verified row is never overwritten.
func TestRunCreatesUpdatesSkipsAndProtectsVerifiedRows(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	stubStipendium(t, client, httpclienttest.Text(stipendiumFixture(t)))

	ctx := client.Context()
	source := createSource(t, ctx, "stipendium-hungaricum")

	first, err := scraper.Run(ctx, source)
	if err != nil {
		t.Fatalf("first run: %v", err)
	}
	if first.Status != models.ScrapeSuccess {
		t.Fatalf("first run status = %q, want success", first.Status)
	}
	if first.FetchedCount != 3 || first.CreatedCount != 3 || first.UpdatedCount != 0 || first.SkippedCount != 0 {
		t.Fatalf("first run counts = fetched %d created %d updated %d skipped %d",
			first.FetchedCount, first.CreatedCount, first.UpdatedCount, first.SkippedCount)
	}
	if first.StartedAt == nil || first.FinishedAt == nil {
		t.Fatal("expected the run to record started_at and finished_at")
	}

	rows := scholarshipsOf(t, ctx, source.ID)
	if len(rows) != 3 {
		t.Fatalf("expected 3 rows after the first run, got %d", len(rows))
	}
	for _, row := range rows {
		if row.Status != models.ScholarshipDraft {
			t.Errorf("row %d status = %q, want draft", row.ID, row.Status)
		}
		if row.StaleFlag {
			t.Errorf("row %d should not be stale", row.ID)
		}
		if row.ExternalID == nil || *row.ExternalID == "" {
			t.Errorf("row %d has no external_id", row.ID)
		}
		if row.LastScrapedAt == nil || !row.LastScrapedAt.Equal(*first.StartedAt) {
			t.Errorf("row %d last_scraped_at = %v, want %v", row.ID, row.LastScrapedAt, first.StartedAt)
		}
	}

	healthy := reloadSource(t, ctx, source.ID)
	if healthy.HealthStatus != models.HealthHealthy {
		t.Fatalf("source health = %q, want healthy", healthy.HealthStatus)
	}
	if healthy.LastScrapedAt == nil {
		t.Fatal("expected the source to record last_scraped_at")
	}

	second, err := scraper.Run(ctx, source)
	if err != nil {
		t.Fatalf("second run: %v", err)
	}
	if second.CreatedCount != 0 || second.UpdatedCount != 0 || second.SkippedCount != 3 {
		t.Fatalf("second run counts = created %d updated %d skipped %d, want 0/0/3",
			second.CreatedCount, second.UpdatedCount, second.SkippedCount)
	}

	renamed := rows[0]
	if err := model.Update(ctx, &renamed, db.Values{"name": "Outdated Name"}); err != nil {
		t.Fatal(err)
	}

	third, err := scraper.Run(ctx, source)
	if err != nil {
		t.Fatalf("third run: %v", err)
	}
	if third.CreatedCount != 0 || third.UpdatedCount != 1 || third.SkippedCount != 2 {
		t.Fatalf("third run counts = created %d updated %d skipped %d, want 0/1/2",
			third.CreatedCount, third.UpdatedCount, third.SkippedCount)
	}

	updated := scholarshipsOf(t, ctx, source.ID)
	if updated[0].Name != "Stipendium Hungaricum – BA/BSc" {
		t.Fatalf("changed row name = %q, want the scraped value", updated[0].Name)
	}
	if updated[0].Status != models.ScholarshipDraft {
		t.Fatalf("scraped row status = %q, want draft", updated[0].Status)
	}

	client.Travel(time.Minute)

	curated := updated[1]
	if err := model.Update(ctx, &curated, db.Values{
		"name":        "Admin Curated Name",
		"verified_at": client.Now(),
	}); err != nil {
		t.Fatal(err)
	}

	fourth, err := scraper.Run(ctx, source)
	if err != nil {
		t.Fatalf("fourth run: %v", err)
	}
	if fourth.CreatedCount != 0 || fourth.UpdatedCount != 0 || fourth.SkippedCount != 3 {
		t.Fatalf("fourth run counts = created %d updated %d skipped %d, want 0/0/3",
			fourth.CreatedCount, fourth.UpdatedCount, fourth.SkippedCount)
	}

	protected := scholarshipsOf(t, ctx, source.ID)
	if protected[1].Name != "Admin Curated Name" {
		t.Fatalf("verified row name = %q, want the admin value", protected[1].Name)
	}
	if protected[1].LastScrapedAt == nil || !protected[1].LastScrapedAt.Equal(*fourth.StartedAt) {
		t.Fatalf("verified row last_scraped_at = %v, want %v", protected[1].LastScrapedAt, fourth.StartedAt)
	}
}

// TestRunFlagsRowsTheRunDidNotTouch checks stale detection and the stale_count
// reported in the run meta.
func TestRunFlagsRowsTheRunDidNotTouch(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	stubStipendium(t, client, httpclienttest.Text(stipendiumFixture(t)))

	ctx := client.Context()
	source := createSource(t, ctx, "stipendium-hungaricum")

	neverScraped := createScholarshipRow(t, ctx, source.ID, "never-scraped", nil)
	expired := client.Now().Add(-72 * time.Hour)
	expiredRow := createScholarshipRow(t, ctx, source.ID, "expired", &expired)

	run, err := scraper.Run(ctx, source)
	if err != nil {
		t.Fatalf("run: %v", err)
	}
	if run.Status != models.ScrapeSuccess {
		t.Fatalf("run status = %q, want success", run.Status)
	}
	if run.Meta.V.StaleCount != 2 {
		t.Fatalf("stale_count = %d, want 2", run.Meta.V.StaleCount)
	}

	rows := scholarshipsOf(t, ctx, source.ID)
	for _, row := range rows {
		switch row.ID {
		case neverScraped.ID, expiredRow.ID:
			if !row.StaleFlag {
				t.Errorf("row %d should be stale", row.ID)
			}
		default:
			if row.StaleFlag {
				t.Errorf("scraped row %d should not be stale", row.ID)
			}
		}
	}

	var flagged models.Scholarship

	for _, row := range rows {
		if row.ID != neverScraped.ID && row.ID != expiredRow.ID {
			flagged = row

			break
		}
	}

	if err := model.Update(ctx, &flagged, db.Values{"stale_flag": true}); err != nil {
		t.Fatal(err)
	}

	if _, err := scraper.Run(ctx, source); err != nil {
		t.Fatalf("second run: %v", err)
	}

	recovered := scholarshipsOf(t, ctx, source.ID)
	for _, row := range recovered {
		if row.ID == flagged.ID && row.StaleFlag {
			t.Errorf("row %d was touched by the run but is still stale", row.ID)
		}
	}
}

// TestRunDoesNotFlagAVerifiedRow pins that a verified row is human-owned: the
// scraper neither overwrites it nor flags it stale. The catalog publishes one
// verified row per provider while the adapter emits one row per degree level, so
// a run that cannot see the catalog row would flag it on every run and teach
// admins to ignore the flag.
func TestRunDoesNotFlagAVerifiedRow(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	stubStipendium(t, client, httpclienttest.Text(stipendiumFixture(t)))

	ctx := client.Context()
	source := createSource(t, ctx, "stipendium-hungaricum")

	verified := createScholarshipRow(t, ctx, source.ID, "verified-catalog-row", nil)
	if err := model.Update(ctx, &verified, db.Values{"verified_at": client.Now()}); err != nil {
		t.Fatal(err)
	}

	run, err := scraper.Run(ctx, source)
	if err != nil {
		t.Fatalf("run: %v", err)
	}

	if run.Meta.V.StaleCount != 0 {
		t.Fatalf("stale_count = %d, want 0", run.Meta.V.StaleCount)
	}

	row, err := model.Find[models.Scholarship](ctx, verified.ID)
	if err != nil {
		t.Fatal(err)
	}

	if row.StaleFlag {
		t.Error("a verified row was flagged stale by a run that cannot see it")
	}
}

// TestRunMarksTheSourceDownAndNotifiesEveryAdminOnFetchFailure checks the
// failure path and the admin notification.
func TestRunMarksTheSourceDownAndNotifiesEveryAdminOnFetchFailure(t *testing.T) {
	client := tests.New(t)

	admins := scraperAdmins(t, client, 2)
	client.Create(factories.User)

	stubStipendium(t, client, httpclienttest.Status(503))

	ctx := client.Context()
	source := createSource(t, ctx, "stipendium-hungaricum")

	run, err := scraper.Run(ctx, source)
	if err != nil {
		t.Fatalf("run: %v", err)
	}
	if run.Status != models.ScrapeFailed {
		t.Fatalf("run status = %q, want failed", run.Status)
	}
	if run.Error == nil || *run.Error == "" {
		t.Fatal("expected the run to record the fetch error")
	}

	down := reloadSource(t, ctx, source.ID)
	if down.HealthStatus != models.HealthDown {
		t.Fatalf("source health = %q, want down", down.HealthStatus)
	}

	notifications, err := model.Query[models.Notification]().
		WhereEq("kind", string(models.NotificationScraper)).
		Get(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if len(notifications) != 2 {
		t.Fatalf("expected one scraper notification per admin, got %d", len(notifications))
	}

	recipients := map[int64]bool{}
	for _, notification := range notifications {
		recipients[notification.UserID] = true
		if notification.Title != "Scraper down: stipendium-hungaricum" {
			t.Errorf("notification title = %q", notification.Title)
		}
	}
	for _, admin := range admins {
		if !recipients[admin.ID] {
			t.Errorf("admin %d did not receive a notification", admin.ID)
		}
	}
}

// TestSanityFailureSkipsWritesAndDegradesTheSource checks that a page which no
// longer matches the adapter records a failed run without touching scholarships.
func TestSanityFailureSkipsWritesAndDegradesTheSource(t *testing.T) {
	client := tests.New(t)

	scraperAdmins(t, client, 1)

	// The deadline still reads, but the call links are gone, so the adapter
	// parses and then fails its own sanity check.
	stubStipendium(t, client, httpclienttest.Text(`<html><body>
		<div class="ui card"><div class="content">
			<a href="/news/new/1-deadline" class="header">Application deadline extended to 1 February 2027</a>
			<div class="meta">22 Dec 2026</div>
		</div></div>
	</body></html>`))

	ctx := client.Context()
	source := createSource(t, ctx, "stipendium-hungaricum")

	run, err := scraper.Run(ctx, source)
	if err != nil {
		t.Fatalf("run: %v", err)
	}
	if run.Status != models.ScrapeFailed {
		t.Fatalf("run status = %q, want failed", run.Status)
	}

	degraded := reloadSource(t, ctx, source.ID)
	if degraded.HealthStatus != models.HealthDegraded {
		t.Fatalf("source health = %q, want degraded", degraded.HealthStatus)
	}

	if rows := scholarshipsOf(t, ctx, source.ID); len(rows) != 0 {
		t.Fatalf("expected no scholarship writes on a sanity failure, got %d rows", len(rows))
	}

	notifications, err := model.Query[models.Notification]().
		WhereEq("kind", string(models.NotificationScraper)).
		Get(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if len(notifications) != 1 {
		t.Fatalf("expected one scraper notification, got %d", len(notifications))
	}
}

// TestDispatchScrapersEnqueuesOnlyDueSources checks the schedule job's due
// calculation.
func TestDispatchScrapersEnqueuesOnlyDueSources(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	queued := queuetest.New(client)

	now := client.Now()
	ctx := client.Context()

	// Every source here carries a real adapter key except unadapted, so the only
	// reasons a job may be skipped are due-ness, activity, or a missing adapter.
	dueNever := createSource(t, ctx, "stipendium-hungaricum")
	dueStale := createSource(t, ctx, "australia-awards")
	if err := model.Update(ctx, &dueStale, db.Values{
		"last_scraped_at":         now.Add(-2 * time.Hour),
		"scrape_interval_minutes": 60,
	}); err != nil {
		t.Fatal(err)
	}

	fresh := createSource(t, ctx, "study-in-korea")
	if err := model.Update(ctx, &fresh, db.Values{
		"last_scraped_at":         now.Add(-30 * time.Minute),
		"scrape_interval_minutes": 60,
	}); err != nil {
		t.Fatal(err)
	}

	inactive := createSource(t, ctx, "turkiye-burslari")
	if err := model.Update(ctx, &inactive, db.Values{"is_active": false}); err != nil {
		t.Fatal(err)
	}

	unadapted := createSource(t, ctx, "no-such-adapter")

	client.Attempt(jobs.DispatchScrapers{}).AssertSucceeded()

	queued.AssertPushedTimes[jobs.ScrapeSource](2)
	queued.AssertPushed(func(job queuetest.Job[jobs.ScrapeSource]) bool {
		return job.Job.SourceID == dueNever.ID || job.Job.SourceID == dueStale.ID
	})
	queued.AssertNotPushed(func(job queuetest.Job[jobs.ScrapeSource]) bool {
		return job.Job.SourceID == fresh.ID ||
			job.Job.SourceID == inactive.ID ||
			job.Job.SourceID == unadapted.ID
	})
}
