package seeders

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// sources creates one Source row per distinct source in the seed catalog.
// It is safe to run repeatedly: rows are matched by scraper_key.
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

		values := db.Values{
			"name":          name,
			"url":           "",
			"country":       record.Country,
			"scraper_key":   slugify(name),
			"health_status": string(models.HealthUnknown),
			"is_active":     true,
		}

		if _, _, err := model.UpdateOrCreate[models.Source](ctx,
			db.Values{"scraper_key": slugify(name)},
			values,
		); err != nil {
			return err
		}
	}

	return nil
}
