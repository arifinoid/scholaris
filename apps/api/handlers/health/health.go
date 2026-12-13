package health

import (
	"time"

	"go.laravel.com/date"
	"go.laravel.com/web"
)

// Show reports that the API is up.
func Show(r *web.Request) *web.Response {
	return web.JSON(map[string]any{
		"status":    "ok",
		"timestamp": date.Now(r).UTC().Format(time.RFC3339),
	})
}
