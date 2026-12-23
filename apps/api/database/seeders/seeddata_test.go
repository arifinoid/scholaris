package seeders

import (
	"testing"
	"time"
)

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
