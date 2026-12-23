package jobs

import (
	"context"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/model"
	"go.laravel.com/queue"

	"app/models"
	"app/scraper/sources"
)

// defaultScrapeInterval applies to a source that has no interval stored yet.
const defaultScrapeInterval = 24 * time.Hour

// DispatchScrapers queues a ScrapeSource job for every active source whose
// scrape interval has elapsed and that has a registered adapter. A source with
// no adapter has nothing to scrape: dispatching it would record a failed run
// every interval and notify the admins for a source that was never scrapable.
// Scraping one on purpose, through the admin run-now action, still reports the
// missing adapter.
type DispatchScrapers struct{}

func (DispatchScrapers) Handle(ctx context.Context) error {
	now := date.Now(ctx).UTC()

	active, err := model.Query[models.Source]().
		WhereEq("is_active", true).
		Get(ctx)
	if err != nil {
		return err
	}

	for _, source := range active {
		if _, ok := sources.All[source.ScraperKey]; !ok {
			continue
		}

		if !scrapeDue(source, now) {
			continue
		}

		if _, err := queue.Dispatch(ctx, ScrapeSource{SourceID: source.ID}); err != nil {
			return err
		}
	}

	return nil
}

func scrapeDue(source models.Source, now time.Time) bool {
	if source.LastScrapedAt == nil {
		return true
	}

	interval := time.Duration(source.ScrapeIntervalMinutes) * time.Minute
	if interval <= 0 {
		interval = defaultScrapeInterval
	}

	return source.LastScrapedAt.Add(interval).Before(now)
}
