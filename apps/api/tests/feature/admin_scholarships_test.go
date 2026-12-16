package feature_test

import (
	"fmt"
	"testing"

	"app/database/factories"
	"app/models"
	"app/tests"
)

type createdScholarship struct {
	Data struct {
		ID int64 `json:"id"`
	} `json:"data"`
}

func TestAdminScholarshipRoutesRequireAnAdminToken(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/admin/scholarships").AssertUnauthorized()
	client.PostJSON("/api/v1/admin/scholarships", map[string]any{}).AssertUnauthorized()

	user := client.Create(factories.User)
	client.WithToken(loginToken(t, client, user.Email)).
		GetJSON("/api/v1/admin/scholarships").
		AssertForbidden()
}

func TestAdminCanCreateShowUpdateVerifyAndStaleAScholarship(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	created := client.PostJSON("/api/v1/admin/scholarships", map[string]any{
		"slug":     "test-scheme",
		"name":     "Test Scheme",
		"provider": "Test Provider",
		"country":  "Testland",
		"level":    "s2",
		"funding":  "partial",
		"status":   "draft",
	}).AssertCreated().JSON[createdScholarship]()

	path := fmt.Sprintf("/api/v1/admin/scholarships/%d", created.Data.ID)

	client.GetJSON(path).AssertOK().AssertJSONPath("data.slug", "test-scheme")

	client.PutJSON(path, map[string]any{"name": "Renamed Scheme"}).
		AssertOK().
		AssertJSONPath("data.name", "Renamed Scheme")

	client.PostJSON(path+"/verify", map[string]any{}).
		AssertOK().
		AssertJSONPath("data.status", "open").
		AssertJSONPathWhere("data.verified_at", func(value any) bool { return value != nil })

	client.PatchJSON(path+"/stale", map[string]any{"stale_flag": true}).
		AssertOK().
		AssertJSONPath("data.stale_flag", true)

	client.GetJSON("/api/v1/admin/scholarships").
		AssertOK().
		AssertJSONPath("meta.total", 19)
}

func TestAdminScholarshipValidationRejectsAnInvalidPayload(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	client.PostJSON("/api/v1/admin/scholarships", map[string]any{
		"slug":     "missing-fields",
		"name":     "Missing Fields",
		"provider": "Test Provider",
		"country":  "Testland",
		"level":    "s1",
		"funding":  "fully",
		"status":   "draft",
	}).AssertCreated()

	client.PostJSON("/api/v1/admin/scholarships", map[string]any{
		"slug":     "missing-fields",
		"name":     "Duplicate Slug",
		"provider": "Test Provider",
		"country":  "Testland",
		"level":    "s1",
		"funding":  "fully",
		"status":   "draft",
	}).AssertUnprocessable().AssertInvalid("slug")
}

func TestAdminCanCreateListUpdateAndDeleteNestedDocuments(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	list := client.GetJSON("/api/v1/admin/scholarships").AssertOK()
	items := list.JSON[map[string]any]()["data"].([]any)
	if len(items) == 0 {
		t.Fatal("expected the seeded catalog to be listed")
	}

	first := items[0].(map[string]any)
	id := int64(first["id"].(float64))
	path := fmt.Sprintf("/api/v1/admin/scholarships/%d", id)

	client.GetJSON(path+"/documents").
		AssertOK().
		AssertJSONCount("data", 0)

	created := client.PostJSON(path+"/documents", map[string]any{
		"name":        "Passport",
		"is_required": true,
		"sort_order":  1,
	}).AssertCreated()

	document := created.JSON[map[string]any]()["data"].(map[string]any)
	documentID := int64(document["id"].(float64))

	client.GetJSON(path+"/documents").
		AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.name", "Passport")

	client.PutJSON(fmt.Sprintf("/api/v1/admin/documents/%d", documentID), map[string]any{
		"is_required": false,
	}).AssertOK().AssertJSONPath("data.is_required", false)

	client.DeleteJSON(fmt.Sprintf("/api/v1/admin/documents/%d", documentID), nil).
		AssertNoContent()
}

func TestAdminCanCreateAndUpdateSources(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	created := client.PostJSON("/api/v1/admin/sources", map[string]any{
		"name":        "Test Source",
		"url":         "https://example.com",
		"country":     "Testland",
		"scraper_key": "test-source",
	}).AssertCreated()

	source := created.JSON[map[string]any]()["data"].(map[string]any)
	sourceID := int64(source["id"].(float64))

	client.GetJSON("/api/v1/admin/sources").
		AssertOK().
		AssertJSONCount("data", 18)

	client.PutJSON(fmt.Sprintf("/api/v1/admin/sources/%d", sourceID), map[string]any{
		"health_status": "healthy",
		"is_active":     false,
	}).AssertOK().
		AssertJSONPath("data.health_status", "healthy").
		AssertJSONPath("data.is_active", false)
}
