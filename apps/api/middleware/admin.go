// Package middleware holds HTTP middleware that is not tied to one handler.
package middleware

import (
	"net/http"

	"go.laravel.com/web"

	"app/models"
)

// RequireAdmin allows a request only when the bearer token belongs to a user
// with the admin role.
func RequireAdmin(r *web.Request, next web.Next) *web.Response {
	user := models.CurrentUser(r.Context())
	if user == nil || user.Role != models.RoleAdmin {
		return web.Abort(http.StatusForbidden)
	}

	return next(r)
}
