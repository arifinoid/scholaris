package feature_test

import (
	"testing"

	"go.laravel.com/model"

	"app/models"
	"app/tests"
)

func TestTheDatabaseSeederIsIdempotent(t *testing.T) {
	client := tests.New(t)

	// Running the seeder twice must not fail on the unique email constraint.
	client.Seed("database")
	client.Seed("database")
}

// TestSeedingRekeysALegacySource guards the provider/adaptor mismatch: a source
// seeded before its provider had an adapter carries the slugified name as its
// scraper_key, which no adapter registers. Re-seeding must adopt the adapter key
// rather than adding a second row, or the orphan is dispatched every hour, fails
// with "no adapter", and marks itself down.
func TestSeedingRekeysALegacySource(t *testing.T) {
	client := tests.New(t)

	if err := model.Create(client.Context(), &models.Source{
		Name:         "Hungarian Government",
		ScraperKey:   "hungarian-government",
		Country:      "Hungary",
		HealthStatus: models.HealthUnknown,
		IsActive:     true,
	}); err != nil {
		t.Fatal(err)
	}

	client.Seed("sources")

	sources, err := model.Query[models.Source]().WhereEq("name", "Hungarian Government").Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	if len(sources) != 1 {
		t.Fatalf("expected one source for the provider, got %d", len(sources))
	}

	if sources[0].ScraperKey != "stipendium-hungaricum" {
		t.Fatalf("expected the adapter key to replace the legacy one, got %q", sources[0].ScraperKey)
	}
}

// TestSeedingMergesAnOrphanIntoTheAdapterKeyedSource covers the state a database
// seeded before the adapter keys existed is actually in: the provider has both a
// legacy row and the adapter-keyed one. Seeding must leave a single source and
// must not leave the legacy row's scholarships behind.
func TestSeedingMergesAnOrphanIntoTheAdapterKeyedSource(t *testing.T) {
	client := tests.New(t)

	legacy := models.Source{
		Name:         "Hungarian Government",
		ScraperKey:   "hungarian-government",
		Country:      "Hungary",
		HealthStatus: models.HealthUnknown,
		IsActive:     true,
	}
	if err := model.Create(client.Context(), &legacy); err != nil {
		t.Fatal(err)
	}

	orphaned := models.Scholarship{
		Slug:     "orphaned-stipendium",
		Name:     "Orphaned Stipendium",
		Provider: "Hungarian Government",
		Country:  "Hungary",
		SourceID: &legacy.ID,
	}
	if err := model.Create(client.Context(), &orphaned); err != nil {
		t.Fatal(err)
	}

	client.Seed("sources")

	sources, err := model.Query[models.Source]().WhereEq("name", "Hungarian Government").Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	if len(sources) != 1 {
		t.Fatalf("expected the orphan to be merged into one source, got %d", len(sources))
	}

	if sources[0].ScraperKey != "stipendium-hungaricum" {
		t.Fatalf("expected the adapter key to survive, got %q", sources[0].ScraperKey)
	}

	moved, err := model.Query[models.Scholarship]().WhereEq("id", orphaned.ID).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	if moved.SourceID == nil || *moved.SourceID != sources[0].ID {
		t.Fatalf("expected the scholarship to follow its source, got %v", moved.SourceID)
	}
}
