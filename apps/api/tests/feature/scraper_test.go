package feature_test

import (
	"os"
	"strconv"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/httpclienttest"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

const stipendiumFixtureURL = "https://apply.stipendiumhungaricum.hu/"

type scraperRunEnvelope struct {
	Data struct {
		ID       int64               `json:"id"`
		SourceID int64               `json:"source_id"`
		Status   models.ScrapeStatus `json:"status"`
	} `json:"data"`
}

func TestScrapeRunAdminRoutesRequireAnAdminToken(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/admin/scrape-runs").AssertUnauthorized()
	client.PostJSON("/api/v1/admin/sources/1/run", map[string]any{}).AssertUnauthorized()

	user := client.Create(factories.User)
	client.WithToken(loginToken(t, client, user.Email)).
		GetJSON("/api/v1/admin/scrape-runs").
		AssertForbidden()
	client.WithToken(loginToken(t, client, user.Email)).
		PostJSON("/api/v1/admin/sources/1/run", map[string]any{}).
		AssertForbidden()
}

func TestAdminScrapeRunsIndexPaginatesAndFilters(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	source := createScraperSource(t, client, "stipendium-hungaricum")
	other := createScraperSource(t, client, "australia-awards")

	createScrapeRun(t, client, source.ID, models.ScrapeSuccess, 2)
	createScrapeRun(t, client, source.ID, models.ScrapeFailed, 1)
	createScrapeRun(t, client, other.ID, models.ScrapeSuccess, 0)

	client.GetJSON("/api/v1/admin/scrape-runs").
		AssertOK().
		AssertJSONCount("data", 3).
		AssertJSONPath("meta.per_page", 20).
		AssertJSONPath("meta.total", 3)

	client.GetJSON("/api/v1/admin/scrape-runs?per_page=2").
		AssertOK().
		AssertJSONCount("data", 2).
		AssertJSONPath("meta.per_page", 2).
		AssertJSONPath("meta.last_page", 2)

	client.GetJSON("/api/v1/admin/scrape-runs?per_page=1000").
		AssertOK().
		AssertJSONPath("meta.per_page", 100)

	client.GetJSON("/api/v1/admin/scrape-runs?source_id="+strconv.FormatInt(source.ID, 10)+"&status=success").
		AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.source_id", source.ID).
		AssertJSONPath("data.0.status", "success").
		AssertJSONPath("data.0.source.name", "stipendium-hungaricum")

	client.GetJSON("/api/v1/admin/scrape-runs?status=failed").
		AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.status", "failed")
}

func TestAdminSourceRunReturns404ForAnUnknownSource(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	client.PostJSON("/api/v1/admin/sources/999999/run", map[string]any{}).AssertNotFound()
}

// A source can only have one pending run, so a second "run now" must adopt the
// run that is already waiting instead of queueing a second scrape for the same
// source.
func TestAdminSourceRunAdoptsAnExistingPendingRun(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	// An unregistered adapter key keeps the triggered job away from the network.
	source := createScraperSource(t, client, "no-such-adapter")
	existing := createScrapeRun(t, client, source.ID, models.ScrapePending, 0)

	path := "/api/v1/admin/sources/" + strconv.FormatInt(source.ID, 10) + "/run"
	triggered := client.PostJSON(path, map[string]any{}).
		AssertAccepted().
		JSON[scraperRunEnvelope]()

	if triggered.Data.ID != existing.ID {
		t.Fatalf("run id = %d, want the pending run %d adopted", triggered.Data.ID, existing.ID)
	}

	count, err := model.Query[models.ScrapeRun]().WhereEq("source_id", source.ID).Count(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if count != 1 {
		t.Fatalf("scrape runs for the source = %d, want 1", count)
	}
}

// The uniqueness that makes the adopt above safe is a database constraint, not
// just the handler: a direct insert of a second pending run must be rejected,
// while a finished run must not block the next one.
func TestOnlyOnePendingScrapeRunPerSourceCanBeStored(t *testing.T) {
	client := tests.New(t)
	source := createScraperSource(t, client, "pending-run-constraint")
	first := createScrapeRun(t, client, source.ID, models.ScrapePending, 0)

	duplicate := models.ScrapeRun{SourceID: source.ID, Status: models.ScrapePending}
	if err := model.Create(client.Context(), &duplicate); !db.IsUniqueViolation(err) {
		t.Fatalf("second pending run: err = %v, want a unique violation", err)
	}

	// Only a pending run occupies the index, so a finished one leaves room.
	if err := model.Update(client.Context(), &first, db.Values{"status": models.ScrapeSuccess}); err != nil {
		t.Fatal(err)
	}

	next := models.ScrapeRun{SourceID: source.ID, Status: models.ScrapePending}
	if err := model.Create(client.Context(), &next); err != nil {
		t.Fatalf("a finished run must not block a new pending run: %v", err)
	}
}

// TestScrapingEndToEndThroughTheAdminApi stubs the source page, triggers a run
// over HTTP, and checks the rows, run, source health, and admin listing.
func TestScrapingEndToEndThroughTheAdminApi(t *testing.T) {
	client := tests.New(t)

	raw, err := readScraperFixture("stipendium-hungaricum.html")
	if err != nil {
		t.Fatal(err)
	}

	httpclienttest.New(client).
		Respond(stipendiumFixtureURL, httpclienttest.Text(raw)).
		PreventStrayRequests()

	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	source := createScraperSource(t, client, "stipendium-hungaricum")
	path := "/api/v1/admin/sources/" + strconv.FormatInt(source.ID, 10) + "/run"

	triggered := client.PostJSON(path, map[string]any{}).
		AssertAccepted().
		JSON[scraperRunEnvelope]()

	if triggered.Data.ID == 0 {
		t.Fatal("expected the response to carry the run id")
	}
	if triggered.Data.Status != models.ScrapePending {
		t.Fatalf("response status = %q, want the pending snapshot", triggered.Data.Status)
	}
	if triggered.Data.SourceID != source.ID {
		t.Fatalf("response source_id = %d, want %d", triggered.Data.SourceID, source.ID)
	}

	rows, err := model.Query[models.Scholarship]().
		WhereEq("source_id", source.ID).
		Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(rows) != 3 {
		t.Fatalf("expected 3 scraped rows, got %d", len(rows))
	}
	for _, row := range rows {
		if row.Status != models.ScholarshipDraft {
			t.Errorf("row %d status = %q, want draft", row.ID, row.Status)
		}
	}

	updated, err := model.Find[models.Source](client.Context(), source.ID)
	if err != nil {
		t.Fatal(err)
	}
	if updated.HealthStatus != models.HealthHealthy {
		t.Fatalf("source health = %q, want healthy", updated.HealthStatus)
	}

	client.GetJSON("/api/v1/admin/scrape-runs").
		AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.id", triggered.Data.ID).
		AssertJSONPath("data.0.status", "success").
		AssertJSONPath("data.0.fetched_count", 3).
		AssertJSONPath("data.0.created_count", 3).
		AssertJSONPath("data.0.source.health_status", "healthy")
}

// TestSeedSourcesUseAdapterUrlsOnlyWhenEmpty checks the seeder sets adapter URLs
// and never clobbers an admin edit.
func TestSeedSourcesUseAdapterUrlsOnlyWhenEmpty(t *testing.T) {
	client := tests.New(t)

	client.Seed("sources")

	source, err := model.Query[models.Source]().
		WhereEq("scraper_key", "stipendium-hungaricum").
		First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if source.URL != stipendiumFixtureURL {
		t.Fatalf("seeded url = %q, want the adapter URL", source.URL)
	}
	if source.ScrapeIntervalMinutes != 1440 {
		t.Fatalf("seeded interval = %d, want 1440", source.ScrapeIntervalMinutes)
	}

	popular, err := model.Query[models.Source]().
		WhereEq("scraper_key", "turkiye-burslari").
		First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if popular.ScrapeIntervalMinutes != 60 {
		t.Fatalf("popular interval = %d, want 60", popular.ScrapeIntervalMinutes)
	}

	if err := model.Update(client.Context(), &source, db.Values{"url": "https://admin.example.com/custom"}); err != nil {
		t.Fatal(err)
	}

	client.Seed("sources")

	reloaded, err := model.Find[models.Source](client.Context(), source.ID)
	if err != nil {
		t.Fatal(err)
	}
	if reloaded.URL != "https://admin.example.com/custom" {
		t.Fatalf("re-seed changed the admin url to %q", reloaded.URL)
	}
}

func createScraperSource(t *testing.T, client *laraveltest.Client, key string) models.Source {
	t.Helper()

	source := models.Source{
		Name:         key,
		URL:          stipendiumFixtureURL,
		Country:      "Testland",
		ScraperKey:   key,
		HealthStatus: models.HealthUnknown,
		IsActive:     true,
	}
	if err := model.Create(client.Context(), &source); err != nil {
		t.Fatalf("create source: %v", err)
	}

	return source
}

func createScrapeRun(t *testing.T, client *laraveltest.Client, sourceID int64, status models.ScrapeStatus, staleCount int) models.ScrapeRun {
	t.Helper()

	run := models.ScrapeRun{
		SourceID: sourceID,
		Status:   status,
		Meta:     db.NewJSON(models.ScrapeRunMeta{StaleCount: staleCount}),
	}
	if err := model.Create(client.Context(), &run); err != nil {
		t.Fatalf("create scrape run: %v", err)
	}

	return run
}

func readScraperFixture(name string) (string, error) {
	raw, err := os.ReadFile("../../scraper/sources/testdata/" + name)
	if err != nil {
		return "", err
	}

	return string(raw), nil
}
