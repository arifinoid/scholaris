package admin

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// StoreDocument is the create payload for a document requirement.
type StoreDocument struct {
	Name        string  `json:"name"`
	IsRequired  *bool   `json:"is_required"`
	Description *string `json:"description"`
	SortOrder   int     `json:"sort_order"`
}

func (f *StoreDocument) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(2000)),
	)
}

// UpdateDocument is the update payload; omitted fields keep their value.
type UpdateDocument struct {
	Name        validation.Sometimes[string]  `json:"name"`
	IsRequired  validation.Sometimes[bool]    `json:"is_required"`
	Description validation.Sometimes[*string] `json:"description"`
	SortOrder   validation.Sometimes[int]     `json:"sort_order"`
}

func (f *UpdateDocument) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.IsRequired, rule.Required),
		rule.Field(&f.Description, rule.Max(2000)),
		rule.Field(&f.SortOrder, rule.Required),
	)
}

// DocumentsIndex lists the document requirements of one scholarship.
func DocumentsIndex(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	documents, err := model.Query[models.DocumentRequirement]().
		WhereEq("scholarship_id", scholarship.ID).
		OrderBy("sort_order").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": documents})
}

// DocumentsStore creates a document requirement for one scholarship.
func DocumentsStore(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreDocument]()
	if err != nil {
		return web.Fail(err)
	}

	document := models.DocumentRequirement{
		ScholarshipID: scholarship.ID,
		Name:          form.Name,
		IsRequired:    true,
		Description:   form.Description,
		SortOrder:     form.SortOrder,
	}
	if err := model.Create(r, &document); err != nil {
		return web.Fail(err)
	}

	// is_required defaults to true at the database level, so a request that
	// explicitly asks for false needs a second write.
	if form.IsRequired != nil && !*form.IsRequired {
		if err := model.Update(r, &document, db.Values{"is_required": false}); err != nil {
			return web.Fail(err)
		}
	}

	return web.Created(map[string]any{"data": document})
}

// DocumentsUpdate changes a document requirement.
func DocumentsUpdate(r *web.Request) *web.Response {
	document, err := model.FromRoute[models.DocumentRequirement](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateDocument]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{
		"name":        form.Name,
		"is_required": form.IsRequired,
		"description": form.Description,
		"sort_order":  form.SortOrder,
	}
	if err := model.Update(r, &document, values); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": document})
}

// DocumentsDestroy deletes a document requirement.
func DocumentsDestroy(r *web.Request) *web.Response {
	document, err := model.FromRoute[models.DocumentRequirement](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &document); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
