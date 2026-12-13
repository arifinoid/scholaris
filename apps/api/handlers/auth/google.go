package auth

import (
	"net/http"

	"go.laravel.com/web"
)

// Google is the start of the Google OAuth flow. Full social login lands in a
// later phase; for now the route is an explicit placeholder.
func Google(r *web.Request) *web.Response {
	return web.Abortf(http.StatusNotImplemented,
		"Google OAuth login is not implemented yet. Use POST /auth/register or POST /auth/login with email and password.")
}

// GoogleCallback receives Google's OAuth redirect. It is a placeholder until
// social login is implemented.
func GoogleCallback(r *web.Request) *web.Response {
	return web.Abortf(http.StatusNotImplemented,
		"Google OAuth login is not implemented yet. Use POST /auth/register or POST /auth/login with email and password.")
}
