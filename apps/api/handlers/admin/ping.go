// Package admin holds handlers for role-gated admin endpoints.
package admin

import (
	"go.laravel.com/web"

	"app/models"
)

// Ping is a placeholder admin endpoint used to verify role gating.
func Ping(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	return web.JSON(map[string]any{
		"message": "admin",
		"user_id": user.ID,
	})
}
