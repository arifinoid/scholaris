package feature_test

import (
	"fmt"
	"testing"

	"app/database/factories"
	"app/models"
	"app/tests"
)

// The admin run log opens a run in a detail screen, so a single run has to be
// reachable by id rather than only as a page of the list.

func TestAdminScrapeRunShowReturnsTheRunWithItsSource(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	admin := client.Create(factories.User, func(user *models.User) { user.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	source := createScraperSource(t, client, "admin-run-detail-test")
	run := createScrapeRun(t, client, source.ID, models.ScrapeSuccess, 4)

	client.GetJSON(fmt.Sprintf("/api/v1/admin/scrape-runs/%d", run.ID)).
		AssertOK().
		AssertJSONPath("data.id", run.ID).
		AssertJSONPath("data.status", string(models.ScrapeSuccess)).
		AssertJSONPath("data.source_id", source.ID).
		AssertJSONPath("data.source.name", source.Name).
		AssertJSONPath("data.source.url", source.URL).
		AssertJSONPath("data.meta.stale_count", 4).
		// The source projection is a summary, so the scraper configuration must
		// not travel with the run log.
		AssertJSONMissingPath("data.source.scraper_key").
		AssertJSONMissingPath("data.source.scrape_interval_minutes").
		AssertJSONMissingPath("data.source.last_scraped_at").
		AssertJSONMissingPath("data.source.created_at")
}

func TestAdminScrapeRunShowRequiresAnAdminToken(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	source := createScraperSource(t, client, "admin-run-auth-test")
	run := createScrapeRun(t, client, source.ID, models.ScrapePending, 0)

	path := fmt.Sprintf("/api/v1/admin/scrape-runs/%d", run.ID)

	client.GetJSON(path).AssertUnauthorized()

	user := client.Create(factories.User)
	client.WithToken(loginToken(t, client, user.Email)).GetJSON(path).AssertForbidden()
}

func TestAdminScrapeRunShowUnknownIDIsNotFound(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User, func(user *models.User) { user.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	client.GetJSON("/api/v1/admin/scrape-runs/999999").AssertNotFound()
}
