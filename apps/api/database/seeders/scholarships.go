package seeders

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// scholarships loads data/scholarships.seed.json into the database, linking
// each row to its Source. It is safe to run repeatedly: rows are matched by
// slug and updated in place.
func scholarships(ctx context.Context) error {
	records, err := loadSeed()
	if err != nil {
		return err
	}

	for _, record := range records {
		source, _, err := model.FirstOrCreate[models.Source](ctx,
			db.Values{"scraper_key": slugify(seedSourceKey(record))},
			db.Values{
				"name":          seedSourceKey(record),
				"url":           "",
				"country":       record.Country,
				"health_status": string(models.HealthUnknown),
				"is_active":     true,
			},
		)
		if err != nil {
			return err
		}

		values := db.Values{
			"name":        record.Name,
			"provider":    record.Provider,
			"country":     record.Country,
			"level":       models.Level(record.Level),
			"funding":     models.Funding(record.Funding),
			"status":      models.ScholarshipStatus(record.Status),
			"deadline_at": record.DeadlineAt,
			"url":         record.URL,
			"source_id":   source.ID,
		}

		if _, _, err := model.UpdateOrCreate[models.Scholarship](ctx,
			db.Values{"slug": record.Slug},
			values,
		); err != nil {
			return err
		}
	}

	return nil
}
