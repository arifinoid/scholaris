package admin

import (
	"net/http"
	"strconv"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/pagination"
	"go.laravel.com/queue"
	"go.laravel.com/web"

	"app/jobs"
	"app/models"
)

// scrapeRunSource is the source summary nested in a scrape run.
type scrapeRunSource struct {
	ID           int64               `json:"id"`
	Name         string              `json:"name"`
	URL          string              `json:"url"`
	Country      string              `json:"country"`
	HealthStatus models.HealthStatus `json:"health_status"`
}

// scrapeRun is one scrape_runs row as the admin API renders it.
type scrapeRun struct {
	ID           int64                `json:"id"`
	SourceID     int64                `json:"source_id"`
	Status       models.ScrapeStatus  `json:"status"`
	StartedAt    *time.Time           `json:"started_at"`
	FinishedAt   *time.Time           `json:"finished_at"`
	DurationMS   int                  `json:"duration_ms"`
	FetchedCount int                  `json:"fetched_count"`
	CreatedCount int                  `json:"created_count"`
	UpdatedCount int                  `json:"updated_count"`
	SkippedCount int                  `json:"skipped_count"`
	Error        *string              `json:"error"`
	Meta         models.ScrapeRunMeta `json:"meta"`
	CreatedAt    time.Time            `json:"created_at"`
	UpdatedAt    time.Time            `json:"updated_at"`
	Source       *scrapeRunSource     `json:"source,omitzero"`
}

type scrapeRunMeta struct {
	CurrentPage int  `json:"current_page"`
	From        *int `json:"from"`
	To          *int `json:"to"`
	PerPage     int  `json:"per_page"`
	LastPage    int  `json:"last_page"`
	Total       int  `json:"total"`
}

type scrapeRunEnvelope struct {
	Data []scrapeRun   `json:"data"`
	Meta scrapeRunMeta `json:"meta"`
}

// scrapeRunFilters are the query parameters the list endpoint accepts.
type scrapeRunFilters struct {
	SourceID int64  `json:"source_id"`
	Status   string `json:"status"`
}

// ScrapeRunsIndex lists scrape runs newest first, optionally filtered by source
// and status.
func ScrapeRunsIndex(r *web.Request) *web.Response {
	filters, err := r.Query[scrapeRunFilters]()
	if err != nil {
		return web.Fail(err)
	}

	query := model.Query[models.ScrapeRun]().With("source")

	if filters.SourceID != 0 {
		query = query.WhereEq("source_id", filters.SourceID)
	}
	if filters.Status != "" {
		query = query.WhereEq("status", models.ScrapeStatus(filters.Status))
	}

	paginator, err := query.OrderByDesc("created_at").Paginate(r, r.Page(perPage(r)))
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(scrapeRunEnvelope{
		Data: scrapeRuns(paginator.Items()),
		Meta: scrapeRunPagination(paginator),
	})
}

// ScrapeRunsShow returns one scrape run with its source summary. The admin run
// log opens a run directly from a notification or a shared link, so it cannot
// rely on the row being on the first page of the list.
func ScrapeRunsShow(r *web.Request) *web.Response {
	run, err := model.Query[models.ScrapeRun]().With("source").FromRoute(r, "id")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": scrapeRunItem(run)})
}

// SourcesRun queues a scrape for one source and returns the pending run. A
// source holds at most one pending run, so a second call adopts the run that is
// already waiting instead of queueing a duplicate scrape.
func SourcesRun(r *web.Request) *web.Response {
	source, err := model.FromRoute[models.Source](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	run := models.ScrapeRun{SourceID: source.ID, Status: models.ScrapePending}
	if err := model.Create(r, &run); err != nil {
		if !db.IsUniqueViolation(err) {
			return web.Fail(err)
		}

		adopted, findErr := model.Query[models.ScrapeRun]().
			WhereEq("source_id", source.ID).
			WhereEq("status", models.ScrapePending).
			OrderByDesc("id").
			First(r)
		if findErr != nil {
			return web.Fail(findErr)
		}

		return web.JSON(map[string]any{"data": scrapeRunItem(adopted)}).WithStatus(http.StatusAccepted)
	}

	if _, err := queue.Dispatch(r, jobs.ScrapeSource{SourceID: source.ID}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": scrapeRunItem(run)}).WithStatus(http.StatusAccepted)
}

func scrapeRuns(runs []models.ScrapeRun) []scrapeRun {
	items := make([]scrapeRun, 0, len(runs))
	for _, run := range runs {
		items = append(items, scrapeRunItem(run))
	}

	return items
}

func scrapeRunItem(run models.ScrapeRun) scrapeRun {
	item := scrapeRun{
		ID:           run.ID,
		SourceID:     run.SourceID,
		Status:       run.Status,
		StartedAt:    run.StartedAt,
		FinishedAt:   run.FinishedAt,
		DurationMS:   run.DurationMS,
		FetchedCount: run.FetchedCount,
		CreatedCount: run.CreatedCount,
		UpdatedCount: run.UpdatedCount,
		SkippedCount: run.SkippedCount,
		Error:        run.Error,
		Meta:         run.Meta.V,
		CreatedAt:    run.CreatedAt,
		UpdatedAt:    run.UpdatedAt,
	}

	if run.Source != nil {
		item.Source = &scrapeRunSource{
			ID:           run.Source.ID,
			Name:         run.Source.Name,
			URL:          run.Source.URL,
			Country:      run.Source.Country,
			HealthStatus: run.Source.HealthStatus,
		}
	}

	return item
}

func scrapeRunPagination(paginator *pagination.Paginator[models.ScrapeRun]) scrapeRunMeta {
	items := paginator.Items()
	from, to := 0, 0
	if len(items) > 0 {
		from = (paginator.CurrentPage()-1)*paginator.PerPage() + 1
		to = from + len(items) - 1
	}

	return scrapeRunMeta{
		CurrentPage: paginator.CurrentPage(),
		From:        &from,
		To:          &to,
		PerPage:     paginator.PerPage(),
		LastPage:    paginator.LastPage(),
		Total:       paginator.Total(),
	}
}

// perPage clamps the requested page size to 1..100, defaulting to 20.
func perPage(r *web.Request) int {
	value, err := strconv.Atoi(r.URL.Query().Get("per_page"))
	if err != nil || value < 1 {
		return 20
	}

	if value > 100 {
		return 100
	}

	return value
}
