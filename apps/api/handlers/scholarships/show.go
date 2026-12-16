package scholarships

import (
	"time"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type sourceDetail struct {
	ID            int64               `json:"id"`
	Name          string              `json:"name"`
	URL           string              `json:"url"`
	Country       string              `json:"country"`
	HealthStatus  models.HealthStatus `json:"health_status"`
	LastScrapedAt *time.Time          `json:"last_scraped_at"`
}

type documentDetail struct {
	ID            int64   `json:"id"`
	ScholarshipID int64   `json:"scholarship_id"`
	Name          string  `json:"name"`
	IsRequired    bool    `json:"is_required"`
	Description   *string `json:"description"`
	SortOrder     int     `json:"sort_order"`
}

type stepDetail struct {
	ID            int64   `json:"id"`
	ScholarshipID int64   `json:"scholarship_id"`
	Order         int     `json:"order"`
	Title         string  `json:"title"`
	Description   *string `json:"description"`
	OffsetDays    int     `json:"offset_days"`
}

type timelineDetail struct {
	ID            int64      `json:"id"`
	ScholarshipID int64      `json:"scholarship_id"`
	EventDate     *time.Time `json:"event_date"`
	Label         string     `json:"label"`
	Description   *string    `json:"description"`
}

type detail struct {
	ID                 int64                    `json:"id"`
	Slug               string                   `json:"slug"`
	Name               string                   `json:"name"`
	Provider           string                   `json:"provider"`
	Country            string                   `json:"country"`
	Level              models.Level             `json:"level"`
	Funding            models.Funding           `json:"funding"`
	Status             models.ScholarshipStatus `json:"status"`
	DeadlineAt         *time.Time               `json:"deadline_at"`
	AnnouncedAt        *time.Time               `json:"announced_at"`
	Duration           *string                  `json:"duration"`
	Language           *string                  `json:"language"`
	EligibilitySummary *string                  `json:"eligibility_summary"`
	Benefits           *string                  `json:"benefits"`
	URL                *string                  `json:"url"`
	SourceID           *int64                   `json:"source_id"`
	StaleFlag          bool                     `json:"stale_flag"`
	VerifiedAt         *time.Time               `json:"verified_at"`
	CreatedAt          time.Time                `json:"created_at"`
	UpdatedAt          time.Time                `json:"updated_at"`
	Source             *sourceDetail            `json:"source"`
	Documents          []documentDetail         `json:"documents"`
	Steps              []stepDetail             `json:"steps"`
	Timeline           []timelineDetail         `json:"timeline"`
}

// Show returns one scholarship by slug with its source, documents, steps, and
// timeline. An unknown slug responds with 404.
func Show(r *web.Request) *web.Response {
	scholarship, err := WithRelations(model.Query[models.Scholarship]()).
		FromRouteBy(r, "slug", "slug")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": detailResource(&scholarship)})
}

// WithRelations eager-loads the relations the detail representation needs,
// each in its display order.
func WithRelations(q *model.Builder[models.Scholarship]) *model.Builder[models.Scholarship] {
	return q.
		With("source").
		WithQuery("documents", func(q *model.Builder[models.DocumentRequirement]) *model.Builder[models.DocumentRequirement] {
			return q.OrderBy("sort_order")
		}).
		WithQuery("steps", func(q *model.Builder[models.ApplicationStep]) *model.Builder[models.ApplicationStep] {
			return q.OrderBy("order")
		}).
		WithQuery("timeline", func(q *model.Builder[models.TimelineEvent]) *model.Builder[models.TimelineEvent] {
			return q.OrderByRaw("event_date ASC NULLS LAST")
		})
}

func detailResource(s *models.Scholarship) detail {
	d := detail{
		ID:                 s.ID,
		Slug:               s.Slug,
		Name:               s.Name,
		Provider:           s.Provider,
		Country:            s.Country,
		Level:              s.Level,
		Funding:            s.Funding,
		Status:             s.Status,
		DeadlineAt:         s.DeadlineAt,
		AnnouncedAt:        s.AnnouncedAt,
		Duration:           s.Duration,
		Language:           s.Language,
		EligibilitySummary: s.EligibilitySummary,
		Benefits:           s.Benefits,
		URL:                s.URL,
		SourceID:           s.SourceID,
		StaleFlag:          s.StaleFlag,
		VerifiedAt:         s.VerifiedAt,
		CreatedAt:          s.CreatedAt,
		UpdatedAt:          s.UpdatedAt,
		Documents:          make([]documentDetail, 0, len(s.Documents)),
		Steps:              make([]stepDetail, 0, len(s.Steps)),
		Timeline:           make([]timelineDetail, 0, len(s.Timeline)),
	}

	if s.Source != nil {
		d.Source = &sourceDetail{
			ID:            s.Source.ID,
			Name:          s.Source.Name,
			URL:           s.Source.URL,
			Country:       s.Source.Country,
			HealthStatus:  s.Source.HealthStatus,
			LastScrapedAt: s.Source.LastScrapedAt,
		}
	}

	for _, document := range s.Documents {
		d.Documents = append(d.Documents, documentDetail{
			ID:            document.ID,
			ScholarshipID: document.ScholarshipID,
			Name:          document.Name,
			IsRequired:    document.IsRequired,
			Description:   document.Description,
			SortOrder:     document.SortOrder,
		})
	}

	for _, step := range s.Steps {
		d.Steps = append(d.Steps, stepDetail{
			ID:            step.ID,
			ScholarshipID: step.ScholarshipID,
			Order:         step.Order,
			Title:         step.Title,
			Description:   step.Description,
			OffsetDays:    step.OffsetDays,
		})
	}

	for _, event := range s.Timeline {
		d.Timeline = append(d.Timeline, timelineDetail{
			ID:            event.ID,
			ScholarshipID: event.ScholarshipID,
			EventDate:     event.EventDate,
			Label:         event.Label,
			Description:   event.Description,
		})
	}

	return d
}
