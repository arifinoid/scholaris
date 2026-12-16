package seeders

import (
	"context"
	"fmt"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// scholarshipDetails loads data/scholarship-details.seed.json, filling the
// detail fields of each scholarship and its documents, steps, and timeline. It
// is safe to run repeatedly: the scholarship is matched by slug, documents by
// scholarship and name, steps by scholarship and order, and timeline events by
// scholarship and label.
func scholarshipDetails(ctx context.Context) error {
	records, err := loadDetailSeed()
	if err != nil {
		return err
	}

	for _, record := range records {
		scholarship, _, err := model.UpdateOrCreate[models.Scholarship](ctx,
			db.Values{"slug": record.Slug},
			db.Values{
				"deadline_at":         record.DeadlineAt,
				"announced_at":        record.AnnouncedAt,
				"url":                 record.URL,
				"language":            record.Language,
				"eligibility_summary": record.EligibilitySummary,
				"benefits":            record.Benefits,
			},
		)
		if err != nil {
			return fmt.Errorf("seed details for %s: %w", record.Slug, err)
		}

		for _, document := range record.Documents {
			if _, _, err := model.UpdateOrCreate[models.DocumentRequirement](ctx,
				db.Values{"scholarship_id": scholarship.ID, "name": document.Name},
				db.Values{
					"is_required": document.IsRequired,
					"description": document.Description,
					"sort_order":  document.SortOrder,
				},
			); err != nil {
				return fmt.Errorf("seed document %s for %s: %w", document.Name, record.Slug, err)
			}
		}

		for _, step := range record.Steps {
			if _, _, err := model.UpdateOrCreate[models.ApplicationStep](ctx,
				db.Values{"scholarship_id": scholarship.ID, "order": step.Order},
				db.Values{
					"title":       step.Title,
					"description": step.Description,
					"offset_days": step.OffsetDays,
				},
			); err != nil {
				return fmt.Errorf("seed step %d for %s: %w", step.Order, record.Slug, err)
			}
		}

		for _, event := range record.Timeline {
			if _, _, err := model.UpdateOrCreate[models.TimelineEvent](ctx,
				db.Values{"scholarship_id": scholarship.ID, "label": event.Label},
				db.Values{
					"event_date":  event.EventDate,
					"description": event.Description,
				},
			); err != nil {
				return fmt.Errorf("seed timeline event %s for %s: %w", event.Label, record.Slug, err)
			}
		}
	}

	return nil
}
