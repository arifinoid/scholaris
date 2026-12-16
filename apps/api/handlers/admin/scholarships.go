package admin

import (
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/handlers/scholarships"
	"app/models"
)

// StoreScholarship is the create payload. Every field a scholarship row needs
// is copied onto the model by hand, so a request can never set columns such as
// created_by or search_vector.
type StoreScholarship struct {
	Slug               string     `json:"slug"`
	Name               string     `json:"name"`
	Provider           string     `json:"provider"`
	Country            string     `json:"country"`
	Level              string     `json:"level"`
	Funding            string     `json:"funding"`
	Status             string     `json:"status"`
	DeadlineAt         *time.Time `json:"deadline_at"`
	AnnouncedAt        *time.Time `json:"announced_at"`
	Duration           *string    `json:"duration"`
	Language           *string    `json:"language"`
	EligibilitySummary *string    `json:"eligibility_summary"`
	Benefits           *string    `json:"benefits"`
	URL                *string    `json:"url"`
	SourceID           *int64     `json:"source_id"`
}

func (f *StoreScholarship) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Slug, rule.Required, rule.Max(255), model.Unique[models.Scholarship]()),
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Provider, rule.Required, rule.Max(255)),
		rule.Field(&f.Country, rule.Required, rule.Max(255)),
		rule.Field(&f.Level, rule.Required, rule.In("s1", "s2", "s3")),
		rule.Field(&f.Funding, rule.Required, rule.In("fully", "partial", "unknown")),
		rule.Field(&f.Status, rule.Required, rule.In("draft", "open", "closed", "announced")),
		rule.Field(&f.DeadlineAt, rule.DateTime),
		rule.Field(&f.AnnouncedAt, rule.DateTime),
		rule.Field(&f.Duration, rule.Max(255)),
		rule.Field(&f.Language, rule.Max(255)),
		rule.Field(&f.URL, rule.URL),
		rule.Field(&f.SourceID, model.Exists[models.Source]()),
	)
}

// UpdateScholarship is the update payload. Fields are Sometimes, so a request
// may send only what it changes; a null pointer clears a nullable column.
type UpdateScholarship struct {
	ID                 int64                            `json:"-"`
	Slug               validation.Sometimes[string]     `json:"slug"`
	Name               validation.Sometimes[string]     `json:"name"`
	Provider           validation.Sometimes[string]     `json:"provider"`
	Country            validation.Sometimes[string]     `json:"country"`
	Level              validation.Sometimes[string]     `json:"level"`
	Funding            validation.Sometimes[string]     `json:"funding"`
	Status             validation.Sometimes[string]     `json:"status"`
	DeadlineAt         validation.Sometimes[*time.Time] `json:"deadline_at"`
	AnnouncedAt        validation.Sometimes[*time.Time] `json:"announced_at"`
	Duration           validation.Sometimes[*string]    `json:"duration"`
	Language           validation.Sometimes[*string]    `json:"language"`
	EligibilitySummary validation.Sometimes[*string]    `json:"eligibility_summary"`
	Benefits           validation.Sometimes[*string]    `json:"benefits"`
	URL                validation.Sometimes[*string]    `json:"url"`
	SourceID           validation.Sometimes[*int64]     `json:"source_id"`
}

func (f *UpdateScholarship) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Slug, rule.Required, rule.Max(255), model.Unique[models.Scholarship]().Ignore(f.ID)),
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Provider, rule.Required, rule.Max(255)),
		rule.Field(&f.Country, rule.Required, rule.Max(255)),
		rule.Field(&f.Level, rule.Required, rule.In("s1", "s2", "s3")),
		rule.Field(&f.Funding, rule.Required, rule.In("fully", "partial", "unknown")),
		rule.Field(&f.Status, rule.Required, rule.In("draft", "open", "closed", "announced")),
		rule.Field(&f.DeadlineAt, rule.DateTime),
		rule.Field(&f.AnnouncedAt, rule.DateTime),
		rule.Field(&f.Duration, rule.Max(255)),
		rule.Field(&f.Language, rule.Max(255)),
		rule.Field(&f.URL, rule.URL),
		rule.Field(&f.SourceID, model.Exists[models.Source]()),
	)
}

// Index lists scholarships with the same filters and pagination as the public
// list endpoint.
func Index(r *web.Request) *web.Response {
	paginator, err := scholarships.Paginate(r)
	if err != nil {
		return web.Fail(err)
	}

	return scholarships.Respond(paginator)
}

// Store creates a scholarship.
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreScholarship]()
	if err != nil {
		return web.Fail(err)
	}

	scholarship := models.Scholarship{
		Slug:               form.Slug,
		Name:               form.Name,
		Provider:           form.Provider,
		Country:            form.Country,
		Level:              models.Level(form.Level),
		Funding:            models.Funding(form.Funding),
		Status:             models.ScholarshipStatus(form.Status),
		DeadlineAt:         form.DeadlineAt,
		AnnouncedAt:        form.AnnouncedAt,
		Duration:           form.Duration,
		Language:           form.Language,
		EligibilitySummary: form.EligibilitySummary,
		Benefits:           form.Benefits,
		URL:                form.URL,
		SourceID:           form.SourceID,
	}
	if user := models.CurrentUser(r); user != nil {
		scholarship.CreatedBy = &user.ID
	}

	if err := model.Create(r, &scholarship); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": scholarship})
}

// Show returns one scholarship with its relations.
func Show(r *web.Request) *web.Response {
	scholarship, err := scholarships.WithRelations(model.Query[models.Scholarship]()).
		FromRoute(r, "id")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": scholarship})
}

// Update changes a scholarship. Only the fields the request sends are written.
func Update(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form := UpdateScholarship{ID: scholarship.ID}
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	values := db.Values{
		"slug":                form.Slug,
		"name":                form.Name,
		"provider":            form.Provider,
		"country":             form.Country,
		"level":               form.Level,
		"funding":             form.Funding,
		"status":              form.Status,
		"deadline_at":         form.DeadlineAt,
		"announced_at":        form.AnnouncedAt,
		"duration":            form.Duration,
		"language":            form.Language,
		"eligibility_summary": form.EligibilitySummary,
		"benefits":            form.Benefits,
		"url":                 form.URL,
		"source_id":           form.SourceID,
	}

	if err := model.Update(r, &scholarship, values); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": scholarship})
}

// Destroy deletes a scholarship.
func Destroy(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &scholarship); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// Verify marks a scholarship verified and open.
func Verify(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &scholarship, db.Values{
		"verified_at": date.Now(r).UTC(),
		"status":      models.ScholarshipOpen,
	}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": scholarship})
}

// Stale flags or unflags a scholarship as stale.
func Stale(r *web.Request) *web.Response {
	form, err := r.Validate[StaleScholarship]()
	if err != nil {
		return web.Fail(err)
	}

	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &scholarship, db.Values{"stale_flag": form.StaleFlag}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": scholarship})
}

// StaleScholarship is the stale-flag payload.
type StaleScholarship struct {
	StaleFlag bool `json:"stale_flag"`
}

func (f *StaleScholarship) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.StaleFlag, rule.Required))
}
