package seeders

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	scraperSources "app/scraper/sources"
)

// TestSeededAdapterSourcesResolveToAnAdapter pins the seed mapping to the adapter
// registry. The seeder writes scraper_key and url straight into the sources
// table, so a key that is misspelled or a URL that drifts from the adapter leaves
// a source that silently never scrapes. Both halves are checked here: the key
// must name a registered adapter, and the URL the seeder publishes must be the
// one the adapter actually fetches.
func TestSeededAdapterSourcesResolveToAnAdapter(t *testing.T) {
	if len(adapterSources) == 0 {
		t.Fatal("expected the seed to declare at least one adapter source")
	}

	for name, seeded := range adapterSources {
		adapter, ok := scraperSources.All[seeded.Key]
		if !ok {
			t.Errorf("%s: scraper_key %q names no registered adapter", name, seeded.Key)
			continue
		}

		if got := adapter.BaseURL(); got != seeded.URL {
			t.Errorf("%s: seeded url %q, adapter fetches %q", name, seeded.URL, got)
		}

		if seeded.Interval <= 0 {
			t.Errorf("%s: scrape interval %d is not positive", name, seeded.Interval)
		}
	}
}

// TestSeededAdapterRowsCarryAnAdapterIdentity pins the curated catalog to the
// identities the adapters themselves emit. A seeded row carries no provider
// identifier of its own, so without an external_id the scraper cannot recognise
// it: it writes a second, unverified row for a scholarship the catalog already
// publishes. The identity is checked against the adapter's saved page rather
// than trusted, so a seed row that names an item the adapter no longer emits
// fails here instead of silently duplicating at the next scrape.
func TestSeededAdapterRowsCarryAnAdapterIdentity(t *testing.T) {
	catalog, err := loadSeed()
	if err != nil {
		t.Fatal(err)
	}

	emitted := adapterExternalIDs(t)

	checked := 0

	for _, record := range catalog {
		seeded, ok := adapterSources[seedSourceKey(record)]
		if !ok {
			continue
		}

		ids, ok := emitted[seeded.Key]
		if !ok {
			t.Errorf("%s: no adapter fixture to check %s against", record.Slug, seeded.Key)
			continue
		}

		checked++

		if record.ExternalID == nil || *record.ExternalID == "" {
			// An adapter that publishes one item has no ambiguity: the curated
			// row must be that item. A source with several items may publish a
			// programme-level row, which is deliberately left unmatched.
			if len(ids) == 1 {
				t.Errorf("%s: the %s adapter emits one item but the curated row declares no external_id, so the scraper writes a duplicate",
					record.Slug, seeded.Key)
			}

			continue
		}

		if !ids[*record.ExternalID] {
			t.Errorf("%s: external_id %q is not an item the %s adapter emits",
				record.Slug, *record.ExternalID, seeded.Key)
		}
	}

	if checked == 0 {
		t.Fatal("expected the catalog to carry at least one adapter-backed row")
	}
}

// adapterExternalIDs parses every adapter's saved page and returns the item
// identities it emits, keyed by scraper key.
func adapterExternalIDs(t *testing.T) map[string]map[string]bool {
	t.Helper()

	identities := make(map[string]map[string]bool, len(scraperSources.All))

	for key, adapter := range scraperSources.All {
		parser, ok := adapter.(scraperSources.Parser)
		if !ok {
			t.Fatalf("%s: adapter cannot parse", key)
		}

		// The fixtures live beside the adapters, two levels above the seeders.
		raw, err := os.ReadFile(filepath.Join("..", "..", "scraper", "sources", "testdata", key+".html"))
		if err != nil {
			t.Fatalf("read fixture for %s: %v", key, err)
		}

		items, err := parser.Parse(raw)
		if err != nil {
			t.Fatalf("parse fixture for %s: %v", key, err)
		}

		set := make(map[string]bool, len(items))
		for _, item := range items {
			set[item.ExternalID] = true
		}

		identities[key] = set
	}

	return identities
}

// TestTheTwoSeedFilesAgreeOnSharedRows pins the catalog and the detail seed
// against each other. scholarshipDetails runs after the catalog seeder and
// overwrites deadline_at and url, so a row carried by both files must hold the
// same values in each; otherwise a correction made to the catalog is silently
// reverted on the next seed and the two sources of truth drift apart.
func TestTheTwoSeedFilesAgreeOnSharedRows(t *testing.T) {
	catalog, err := loadSeed()
	if err != nil {
		t.Fatal(err)
	}

	details, err := loadDetailSeed()
	if err != nil {
		t.Fatal(err)
	}

	bySlug := make(map[string]seedRecord, len(catalog))
	for _, record := range catalog {
		bySlug[record.Slug] = record
	}

	shared := 0

	for _, detail := range details {
		record, ok := bySlug[detail.Slug]
		if !ok {
			t.Errorf("detail seed describes %s, which the catalog does not carry", detail.Slug)
			continue
		}

		shared++

		if !sameTime(record.DeadlineAt, detail.DeadlineAt) {
			t.Errorf("%s: catalog deadline %s, detail seed deadline %s",
				detail.Slug, showTime(record.DeadlineAt), showTime(detail.DeadlineAt))
		}

		if !sameString(record.URL, detail.URL) {
			t.Errorf("%s: catalog url %s, detail seed url %s",
				detail.Slug, showString(record.URL), showString(detail.URL))
		}
	}

	if shared == 0 {
		t.Fatal("expected the detail seed to describe at least one catalog row")
	}
}

func sameTime(a, b *time.Time) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}

	return a.Equal(*b)
}

func sameString(a, b *string) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}

	return *a == *b
}

func showTime(value *time.Time) string {
	if value == nil {
		return "none"
	}

	return value.Format(time.RFC3339)
}

func showString(value *string) string {
	if value == nil {
		return "none"
	}

	return *value
}
