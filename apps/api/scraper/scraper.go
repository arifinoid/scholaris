// Package scraper orchestrates one source's fetch, sanity check, upsert, and
// stale detection, recording the outcome in a scrape_runs row.
package scraper

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/notifications"
	"app/scraper/sources"
)

// Run scrapes one source. Fetch and sanity failures are recorded on the run
// and reported through the source's health status; they are not returned as
// errors, so a failing source never fails the queue job that carries it.
func Run(ctx context.Context, source models.Source) (models.ScrapeRun, error) {
	run, err := adoptRun(ctx, source.ID)
	if err != nil {
		return models.ScrapeRun{}, err
	}

	// PostgreSQL timestamps keep microsecond precision, so truncate before the
	// value is both stored and compared; otherwise a touched row can compare as
	// older than the run that touched it and be flagged stale.
	started := date.Now(ctx).UTC().Truncate(time.Microsecond)
	if err := model.Update(ctx, &run, db.Values{
		"status":     string(models.ScrapeRunning),
		"started_at": started,
	}); err != nil {
		return models.ScrapeRun{}, err
	}

	adapter, ok := sources.All[source.ScraperKey]
	if !ok {
		return failRun(ctx, &run, source, started, fmt.Errorf("scraper: no adapter for scraper key %q", source.ScraperKey), models.HealthDown)
	}

	items, err := adapter.Fetch(ctx)
	if err != nil {
		return failRun(ctx, &run, source, started, err, models.HealthDown)
	}

	if sanity, ok := adapter.(sources.Sanity); ok {
		if err := sanity.Sanity(items); err != nil {
			return failRun(ctx, &run, source, started, err, models.HealthDegraded)
		}
	}

	counts, err := upsert(ctx, source, items, started)
	if err != nil {
		return models.ScrapeRun{}, err
	}

	staleCount, err := markStale(ctx, source.ID, started)
	if err != nil {
		return models.ScrapeRun{}, err
	}

	finished := date.Now(ctx).UTC()
	if err := model.Update(ctx, &run, db.Values{
		"status":        string(models.ScrapeSuccess),
		"finished_at":   finished,
		"duration_ms":   elapsedMS(started, finished),
		"fetched_count": len(items),
		"created_count": counts.created,
		"updated_count": counts.updated,
		"skipped_count": counts.skipped,
		"error":         nil,
		"meta":          db.NewJSON(models.ScrapeRunMeta{StaleCount: int(staleCount)}),
	}); err != nil {
		return models.ScrapeRun{}, err
	}

	if err := model.Update(ctx, &source, db.Values{
		"health_status":   models.HealthHealthy,
		"last_scraped_at": started,
	}); err != nil {
		return models.ScrapeRun{}, err
	}

	return findRun(ctx, run.ID)
}

// adoptRun takes the pending run a manual trigger created, or opens a new one.
func adoptRun(ctx context.Context, sourceID int64) (models.ScrapeRun, error) {
	run, err := model.Query[models.ScrapeRun]().
		WhereEq("source_id", sourceID).
		WhereEq("status", string(models.ScrapePending)).
		OrderByDesc("id").
		First(ctx)
	if err == nil {
		return run, nil
	}

	if !db.IsNotFound(err) {
		return models.ScrapeRun{}, err
	}

	run = models.ScrapeRun{SourceID: sourceID, Status: models.ScrapePending}
	if err := model.Create(ctx, &run); err != nil {
		return models.ScrapeRun{}, err
	}

	return run, nil
}

func failRun(ctx context.Context, run *models.ScrapeRun, source models.Source, started time.Time, reason error, health models.HealthStatus) (models.ScrapeRun, error) {
	finished := date.Now(ctx).UTC()
	if err := model.Update(ctx, run, db.Values{
		"status":      string(models.ScrapeFailed),
		"finished_at": finished,
		"duration_ms": elapsedMS(started, finished),
		"error":       reason.Error(),
		"meta":        db.NewJSON(models.ScrapeRunMeta{}),
	}); err != nil {
		return models.ScrapeRun{}, err
	}

	if err := model.Update(ctx, &source, db.Values{"health_status": health}); err != nil {
		return models.ScrapeRun{}, err
	}

	notifyAdmins(ctx, source, health, reason)

	return findRun(ctx, run.ID)
}

func notifyAdmins(ctx context.Context, source models.Source, health models.HealthStatus, reason error) {
	title := fmt.Sprintf("Scraper %s: %s", health, source.Name)
	body := fmt.Sprintf("The last scrape of %s failed: %s.", source.Name, reason.Error())

	_ = notifications.NotifyAdmins(ctx, models.NotificationScraper, title, body)
}

type upsertCounts struct {
	created int
	updated int
	skipped int
}

// upsert creates or updates one row per item. A row an admin verified is never
// overwritten, and a row whose scraped values are unchanged is only touched.
func upsert(ctx context.Context, source models.Source, items []sources.Item, touched time.Time) (upsertCounts, error) {
	var counts upsertCounts

	for _, item := range items {
		slug := sources.Slugify(source.ScraperKey + "-" + item.ExternalID)

		row, err := model.Query[models.Scholarship]().
			WhereEq("source_id", source.ID).
			WhereEq("external_id", item.ExternalID).
			First(ctx)
		if db.IsNotFound(err) {
			row, err = model.Query[models.Scholarship]().
				WhereEq("slug", slug).
				First(ctx)
		}

		if err != nil && !db.IsNotFound(err) {
			return counts, err
		}

		if db.IsNotFound(err) {
			created := models.Scholarship{
				Slug:          slug,
				Name:          item.Name,
				Provider:      item.Provider,
				Country:       item.Country,
				Level:         item.Level,
				Funding:       item.Funding,
				Status:        models.ScholarshipDraft,
				DeadlineAt:    item.DeadlineAt,
				URL:           stringPointer(item.URL),
				Language:      item.Language,
				Benefits:      item.Benefits,
				ExternalID:    stringPointer(item.ExternalID),
				SourceID:      &source.ID,
				StaleFlag:     false,
				LastScrapedAt: &touched,
			}
			if err := model.Create(ctx, &created); err != nil {
				return counts, err
			}

			counts.created++

			continue
		}

		if row.VerifiedAt != nil {
			if err := touch(ctx, &row, touched); err != nil {
				return counts, err
			}

			counts.skipped++

			continue
		}

		if scholarshipDiffers(&row, item) {
			values := scrapedValues(item)
			values["last_scraped_at"] = touched
			values["stale_flag"] = false

			if err := model.Update(ctx, &row, values); err != nil {
				return counts, err
			}

			counts.updated++

			continue
		}

		if err := touch(ctx, &row, touched); err != nil {
			return counts, err
		}

		counts.skipped++
	}

	return counts, nil
}

// touch records that a run saw a row. A row the run touched is not stale, even
// if an earlier run had flagged it.
func touch(ctx context.Context, row *models.Scholarship, touched time.Time) error {
	return model.Update(ctx, row, db.Values{
		"last_scraped_at": touched,
		"stale_flag":      false,
	})
}

// scrapedValues are the columns a scrape writes. Status is deliberately absent:
// a scraped row is drafted on create and only an admin publishes it.
func scrapedValues(item sources.Item) db.Values {
	return db.Values{
		"name":        item.Name,
		"provider":    item.Provider,
		"country":     item.Country,
		"level":       string(item.Level),
		"funding":     string(item.Funding),
		"deadline_at": item.DeadlineAt,
		"url":         stringPointer(item.URL),
		"language":    item.Language,
		"benefits":    item.Benefits,
	}
}

func scholarshipDiffers(row *models.Scholarship, item sources.Item) bool {
	return row.Name != item.Name ||
		row.Provider != item.Provider ||
		row.Country != item.Country ||
		row.Level != item.Level ||
		row.Funding != item.Funding ||
		!optionalStringMatches(row.URL, item.URL) ||
		!optionalStringMatches(row.Language, stringValue(item.Language)) ||
		!optionalStringMatches(row.Benefits, stringValue(item.Benefits)) ||
		!optionalTimeMatches(row.DeadlineAt, item.DeadlineAt)
}

// markStale flags every row of the source that the run did not touch. The
// contract's second rule (an expired deadline that the run missed) is a subset
// of this one, so the single condition covers both. A verified row is exempt: it
// is human-owned, and the catalog publishes one verified row per provider while
// a run emits one row per degree level, so a run that cannot see the catalog row
// would flag it on every run.
func markStale(ctx context.Context, sourceID int64, touched time.Time) (int64, error) {
	return db.Table("scholarships").
		WhereEq("source_id", sourceID).
		WhereNull("verified_at").
		WhereGroup(func(q *db.Query) *db.Query {
			q = q.WhereNull("last_scraped_at")
			q = q.OrWhereLt("last_scraped_at", touched)

			return q
		}).
		Update(ctx, db.Values{"stale_flag": true})
}

func findRun(ctx context.Context, id int64) (models.ScrapeRun, error) {
	return model.Find[models.ScrapeRun](ctx, id)
}

func elapsedMS(started, finished time.Time) int {
	return int(finished.Sub(started).Milliseconds())
}

func stringPointer(value string) *string {
	return &value
}

func stringValue(value *string) string {
	if value == nil {
		return ""
	}

	return *value
}

func optionalStringMatches(column *string, scraped string) bool {
	if column == nil {
		return scraped == ""
	}

	return *column == scraped
}

func optionalTimeMatches(column, scraped *time.Time) bool {
	if column == nil {
		return scraped == nil
	}

	if scraped == nil {
		return false
	}

	return column.Equal(*scraped)
}
