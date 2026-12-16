package jobs

import (
	"context"

	"go.laravel.com/model"

	"app/models"
	"app/scraper"
)

// ScrapeSource runs the scraper for one source.
type ScrapeSource struct {
	SourceID int64
}

func (j ScrapeSource) Handle(ctx context.Context) error {
	source, err := model.Find[models.Source](ctx, j.SourceID)
	if err != nil {
		return err
	}

	_, err = scraper.Run(ctx, source)

	return err
}
