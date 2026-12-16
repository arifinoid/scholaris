package admin

import (
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// StoreTimelineEvent is the create payload for a timeline event.
type StoreTimelineEvent struct {
	EventDate   *time.Time `json:"event_date"`
	Label       string     `json:"label"`
	Description *string    `json:"description"`
	SourceID    *int64     `json:"source_id"`
}

func (f *StoreTimelineEvent) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Label, rule.Required, rule.Max(255)),
		rule.Field(&f.EventDate, rule.DateTime),
		rule.Field(&f.Description, rule.Max(2000)),
		rule.Field(&f.SourceID, model.Exists[models.Source]()),
	)
}

// UpdateTimelineEvent is the update payload; omitted fields keep their value.
type UpdateTimelineEvent struct {
	EventDate   validation.Sometimes[*time.Time] `json:"event_date"`
	Label       validation.Sometimes[string]     `json:"label"`
	Description validation.Sometimes[*string]    `json:"description"`
	SourceID    validation.Sometimes[*int64]     `json:"source_id"`
}

func (f *UpdateTimelineEvent) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Label, rule.Required, rule.Max(255)),
		rule.Field(&f.EventDate, rule.DateTime),
		rule.Field(&f.Description, rule.Max(2000)),
		rule.Field(&f.SourceID, model.Exists[models.Source]()),
	)
}

// TimelineIndex lists the timeline events of one scholarship, dated events
// first and undated events last.
func TimelineIndex(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	events, err := model.Query[models.TimelineEvent]().
		WhereEq("scholarship_id", scholarship.ID).
		OrderByRaw("event_date ASC NULLS LAST").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": events})
}

// TimelineStore creates a timeline event for one scholarship.
func TimelineStore(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreTimelineEvent]()
	if err != nil {
		return web.Fail(err)
	}

	event := models.TimelineEvent{
		ScholarshipID: scholarship.ID,
		EventDate:     form.EventDate,
		Label:         form.Label,
		Description:   form.Description,
		SourceID:      form.SourceID,
	}
	if err := model.Create(r, &event); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": event})
}

// TimelineUpdate changes a timeline event.
func TimelineUpdate(r *web.Request) *web.Response {
	event, err := model.FromRoute[models.TimelineEvent](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateTimelineEvent]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{
		"event_date":  form.EventDate,
		"label":       form.Label,
		"description": form.Description,
		"source_id":   form.SourceID,
	}
	if err := model.Update(r, &event, values); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": event})
}

// TimelineDestroy deletes a timeline event.
func TimelineDestroy(r *web.Request) *web.Response {
	event, err := model.FromRoute[models.TimelineEvent](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &event); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
