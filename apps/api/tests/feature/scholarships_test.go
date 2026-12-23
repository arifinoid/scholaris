package feature_test

import (
	"testing"

	"app/tests"
)

// The counts in this file mirror data/scholarships.seed.json; the seeder tests
// pin the catalog's invariants, these pin the API's shape and paging.
func TestTheSeedCatalogIsVisibleThroughTheAPI(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")

	client.GetJSON("/api/v1/scholarships").
		AssertOK().
		AssertJSONPath("meta.total", 33).
		AssertJSONCount("data", 15)

	client.GetJSON("/api/v1/scholarships?page=2").
		AssertOK().
		AssertJSONPath("meta.total", 33).
		AssertJSONCount("data", 15)

	client.GetJSON("/api/v1/scholarships?page=3").
		AssertOK().
		AssertJSONPath("meta.total", 33).
		AssertJSONCount("data", 3)
}

func TestTheScholarshipListUsesTheDataMetaEnvelope(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")

	client.GetJSON("/api/v1/scholarships").
		AssertOK().
		AssertJSONStructure(map[string]any{
			"data": map[string]any{
				"*": []any{
					"id", "slug", "name", "provider", "country", "level",
					"funding", "status", "deadline_at", "url", "source_id",
					"created_at", "updated_at",
				},
			},
			"meta": []any{"current_page", "from", "to", "per_page", "last_page", "total"},
		})
}

func TestScholarshipsCanBeFilteredByCountry(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")

	client.GetJSON("/api/v1/scholarships?country=South%20Korea").
		AssertOK().
		AssertJSONPath("meta.total", 2).
		AssertJSONCount("data", 2)
}

func TestScholarshipsCanBeFilteredByLevelAndStatus(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")

	client.GetJSON("/api/v1/scholarships?level=s1&status=draft").
		AssertOK().
		AssertJSONPath("meta.total", 8).
		AssertJSONCount("data", 8)
}

func TestScholarshipsCanBeSearched(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")

	client.GetJSON("/api/v1/scholarships?q=Korea").
		AssertOK().
		AssertJSONPath("meta.total", 2)
}

func TestScholarshipsArePaginated(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")

	client.GetJSON("/api/v1/scholarships?page=2").
		AssertOK().
		AssertJSONPath("meta.current_page", 2).
		AssertJSONPath("meta.per_page", 15).
		AssertJSONPath("meta.last_page", 3).
		AssertJSONCount("data", 15)

	client.GetJSON("/api/v1/scholarships?page=3").
		AssertOK().
		AssertJSONPath("meta.current_page", 3).
		AssertJSONCount("data", 3)
}
