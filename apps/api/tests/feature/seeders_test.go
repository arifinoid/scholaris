package feature_test

import (
	"strings"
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

// TestTheSeedCatalogReachesTheLaunchTarget pins the M3 launch criterion: the
// published catalog must carry at least 30 scholarships. A catalog that shrinks
// below the target silently would leave the milestone unmet.
func TestTheSeedCatalogReachesTheLaunchTarget(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")

	rows, err := model.Query[models.Scholarship]().Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	if len(rows) < 30 {
		t.Fatalf("expected the seed catalog to carry at least 30 scholarships, got %d", len(rows))
	}
}

// TestPublishedSeedRowsAreComplete pins what "published" means: a row may only
// carry the open status when its deadline, its official URL and its verification
// are all recorded, and every seeded row must be attached to a source.
func TestPublishedSeedRowsAreComplete(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")

	rows, err := model.Query[models.Scholarship]().Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	published := 0

	for _, row := range rows {
		if row.SourceID == nil {
			t.Errorf("%s: seeded row is not attached to a source", row.Slug)
		}

		if row.Status == models.ScholarshipDraft {
			continue
		}

		if row.URL == nil || strings.TrimSpace(*row.URL) == "" {
			t.Errorf("%s: %s without an official URL", row.Slug, row.Status)
		}
		if row.VerifiedAt == nil {
			t.Errorf("%s: %s without a verification timestamp", row.Slug, row.Status)
		}

		if row.Status == models.ScholarshipOpen || row.Status == models.ScholarshipClosed {
			if row.DeadlineAt == nil {
				t.Errorf("%s: %s without a deadline", row.Slug, row.Status)
			}
		}

		if row.Status == models.ScholarshipOpen {
			published++
		}
	}

	if published == 0 {
		t.Fatalf("expected the seed to publish at least one verified scholarship, got none")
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
