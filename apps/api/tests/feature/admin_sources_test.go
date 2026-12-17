package feature_test

import (
	"fmt"
	"testing"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestAdminSourceStorePersistsScrapeInterval(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	client.PostJSON("/api/v1/admin/sources", map[string]any{
		"name":                    "Interval Source",
		"url":                     "https://example.com",
		"country":                 "Testland",
		"scraper_key":             "interval-source",
		"scrape_interval_minutes": 90,
	}).AssertCreated().
		AssertJSONPath("data.scrape_interval_minutes", float64(90))
}

func TestAdminSourceStoreDefaultsScrapeIntervalWhenOmitted(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	client.PostJSON("/api/v1/admin/sources", map[string]any{
		"name":        "Default Interval Source",
		"url":         "https://example.com",
		"country":     "Testland",
		"scraper_key": "default-interval-source",
	}).AssertCreated().
		AssertJSONPath("data.scrape_interval_minutes", float64(1440))
}

func TestAdminSourceUpdatePersistsScrapeInterval(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	created := client.PostJSON("/api/v1/admin/sources", map[string]any{
		"name":                    "Updated Interval Source",
		"url":                     "https://example.com",
		"country":                 "Testland",
		"scraper_key":             "updated-interval-source",
		"scrape_interval_minutes": 1440,
	}).AssertCreated()

	source := created.JSON[map[string]any]()["data"].(map[string]any)
	sourceID := int64(source["id"].(float64))

	client.PutJSON(fmt.Sprintf("/api/v1/admin/sources/%d", sourceID), map[string]any{
		"scrape_interval_minutes": 30,
	}).AssertOK().
		AssertJSONPath("data.scrape_interval_minutes", float64(30))

	// A partial update must not reset the interval to the database default.
	client.PutJSON(fmt.Sprintf("/api/v1/admin/sources/%d", sourceID), map[string]any{
		"health_status": "healthy",
	}).AssertOK().
		AssertJSONPath("data.scrape_interval_minutes", float64(30))
}

func TestAdminSourceRejectsNonPositiveScrapeInterval(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	for _, interval := range []int{0, -5} {
		client.PostJSON("/api/v1/admin/sources", map[string]any{
			"name":                    fmt.Sprintf("Bad Interval %d", interval),
			"url":                     "https://example.com",
			"country":                 "Testland",
			"scraper_key":             fmt.Sprintf("bad-interval-%d", interval),
			"scrape_interval_minutes": interval,
		}).AssertUnprocessable().AssertInvalid("scrape_interval_minutes")
	}
}
