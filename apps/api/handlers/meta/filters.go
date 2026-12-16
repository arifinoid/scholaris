// Package meta holds read-only reference-data endpoints.
package meta

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

// Filters returns the distinct countries, levels, and providers that scholarships
// currently use, so clients can build filter controls.
func Filters(r *web.Request) *web.Response {
	countries, err := model.Query[models.Scholarship]().
		Distinct().
		Where("country", "<>", "").
		OrderBy("country").
		Pluck[string](r, "country")
	if err != nil {
		return web.Fail(err)
	}

	levels, err := model.Query[models.Scholarship]().
		Distinct().
		OrderBy("level").
		Pluck[models.Level](r, "level")
	if err != nil {
		return web.Fail(err)
	}

	providers, err := model.Query[models.Scholarship]().
		Distinct().
		Where("provider", "<>", "").
		OrderBy("provider").
		Pluck[string](r, "provider")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{
		"data": map[string]any{
			"countries": countries,
			"levels":    levels,
			"providers": providers,
		},
	})
}
