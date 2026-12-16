package admin

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// StoreStep is the create payload for an application step.
type StoreStep struct {
	Order       int     `json:"order"`
	Title       string  `json:"title"`
	Description *string `json:"description"`
	OffsetDays  int     `json:"offset_days"`
}

func (f *StoreStep) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(2000)),
	)
}

// UpdateStep is the update payload; omitted fields keep their value.
type UpdateStep struct {
	Order       validation.Sometimes[int]     `json:"order"`
	Title       validation.Sometimes[string]  `json:"title"`
	Description validation.Sometimes[*string] `json:"description"`
	OffsetDays  validation.Sometimes[int]     `json:"offset_days"`
}

func (f *UpdateStep) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Order, rule.Required),
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(2000)),
		rule.Field(&f.OffsetDays, rule.Required),
	)
}

// StepsIndex lists the application steps of one scholarship.
func StepsIndex(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	steps, err := model.Query[models.ApplicationStep]().
		WhereEq("scholarship_id", scholarship.ID).
		OrderBy("order").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": steps})
}

// StepsStore creates an application step for one scholarship.
func StepsStore(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreStep]()
	if err != nil {
		return web.Fail(err)
	}

	step := models.ApplicationStep{
		ScholarshipID: scholarship.ID,
		Order:         form.Order,
		Title:         form.Title,
		Description:   form.Description,
		OffsetDays:    form.OffsetDays,
	}
	if err := model.Create(r, &step); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": step})
}

// StepsUpdate changes an application step.
func StepsUpdate(r *web.Request) *web.Response {
	step, err := model.FromRoute[models.ApplicationStep](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateStep]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{
		"order":       form.Order,
		"title":       form.Title,
		"description": form.Description,
		"offset_days": form.OffsetDays,
	}
	if err := model.Update(r, &step, values); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": step})
}

// StepsDestroy deletes an application step.
func StepsDestroy(r *web.Request) *web.Response {
	step, err := model.FromRoute[models.ApplicationStep](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &step); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
