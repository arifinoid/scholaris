package middleware

import (
	"net/http"

	"go.laravel.com/web"

	"app/models"
)

// RequireAuth allows a request only when a user is authenticated. A missing or
// rejected token leaves no current user, so the request is unauthorized.
func RequireAuth(r *web.Request, next web.Next) *web.Response {
	if models.CurrentUser(r.Context()) == nil {
		return web.Abort(http.StatusUnauthorized)
	}

	return next(r)
}
