package seeders

import (
	"context"
)

// sources creates one Source row per distinct source in the seed catalog.
// It is safe to run repeatedly: rows are matched by provider name, same-name
// orphans are merged, and a URL an admin already entered is never overwritten.
func sources(ctx context.Context) error {
	records, err := loadSeed()
	if err != nil {
		return err
	}

	seen := map[string]bool{}

	for _, record := range records {
		name := seedSourceKey(record)
		if name == "" || seen[name] {
			continue
		}
		seen[name] = true

		if _, err := findOrCreateSource(ctx, name, record.Country); err != nil {
			return err
		}
	}

	return nil
}
