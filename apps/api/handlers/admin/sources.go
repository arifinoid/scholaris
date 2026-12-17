package admin

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// StoreSource is the create payload for a source.
type StoreSource struct {
	Name                  string                    `json:"name"`
	URL                   string                    `json:"url"`
	Country               string                    `json:"country"`
	ScraperKey            string                    `json:"scraper_key"`
	HealthStatus          string                    `json:"health_status"`
	IsActive              *bool                     `json:"is_active"`
	ScrapeIntervalMinutes validation.Sometimes[int] `json:"scrape_interval_minutes"`
}

func (f *StoreSource) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.URL, rule.Required, rule.URL, rule.Max(255)),
		rule.Field(&f.Country, rule.Required, rule.Max(255)),
		rule.Field(&f.ScraperKey, rule.Required, rule.Max(255), model.Unique[models.Source]()),
		rule.Field(&f.HealthStatus, rule.In("unknown", "healthy", "degraded", "down")),
		// Omitted falls back to the column default of 1440 minutes.
		rule.Field(&f.ScrapeIntervalMinutes, rule.Min(1)),
	)
}

// UpdateSource is the update payload; omitted fields keep their value.
type UpdateSource struct {
	ID                    int64                        `json:"-"`
	Name                  validation.Sometimes[string] `json:"name"`
	URL                   validation.Sometimes[string] `json:"url"`
	Country               validation.Sometimes[string] `json:"country"`
	ScraperKey            validation.Sometimes[string] `json:"scraper_key"`
	HealthStatus          validation.Sometimes[string] `json:"health_status"`
	IsActive              validation.Sometimes[bool]   `json:"is_active"`
	ScrapeIntervalMinutes validation.Sometimes[int]    `json:"scrape_interval_minutes"`
}

func (f *UpdateSource) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.URL, rule.Required, rule.URL, rule.Max(255)),
		rule.Field(&f.Country, rule.Required, rule.Max(255)),
		rule.Field(&f.ScraperKey, rule.Required, rule.Max(255), model.Unique[models.Source]().Ignore(f.ID)),
		rule.Field(&f.HealthStatus, rule.Required, rule.In("unknown", "healthy", "degraded", "down")),
		rule.Field(&f.IsActive, rule.Required),
		rule.Field(&f.ScrapeIntervalMinutes, rule.Min(1)),
	)
}

// SourcesIndex lists every source.
func SourcesIndex(r *web.Request) *web.Response {
	sources, err := model.Query[models.Source]().OrderBy("name").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": sources})
}

// SourcesStore creates a source.
func SourcesStore(r *web.Request) *web.Response {
	form, err := r.Validate[StoreSource]()
	if err != nil {
		return web.Fail(err)
	}

	source := models.Source{
		Name:         form.Name,
		URL:          form.URL,
		Country:      form.Country,
		ScraperKey:   form.ScraperKey,
		HealthStatus: healthStatus(form.HealthStatus),
		IsActive:     true,
		// Zero means the request omitted the field, which lets the column
		// default apply on insert.
		ScrapeIntervalMinutes: form.ScrapeIntervalMinutes.Value,
	}
	if err := model.Create(r, &source); err != nil {
		return web.Fail(err)
	}

	// is_active defaults to true at the database level, so a request that
	// explicitly asks for false needs a second write.
	if form.IsActive != nil && !*form.IsActive {
		if err := model.Update(r, &source, db.Values{"is_active": false}); err != nil {
			return web.Fail(err)
		}
	}

	return web.Created(map[string]any{"data": source})
}

// SourcesUpdate changes a source.
func SourcesUpdate(r *web.Request) *web.Response {
	source, err := model.FromRoute[models.Source](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form := UpdateSource{ID: source.ID}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	values := db.Values{
		"name":                    form.Name,
		"url":                     form.URL,
		"country":                 form.Country,
		"scraper_key":             form.ScraperKey,
		"health_status":           form.HealthStatus,
		"is_active":               form.IsActive,
		"scrape_interval_minutes": form.ScrapeIntervalMinutes,
	}
	if err := model.Update(r, &source, values); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": source})
}

// SourcesDestroy deletes a source.
func SourcesDestroy(r *web.Request) *web.Response {
	source, err := model.FromRoute[models.Source](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &source); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func healthStatus(value string) models.HealthStatus {
	if value == "" {
		return models.HealthUnknown
	}

	return models.HealthStatus(value)
}
