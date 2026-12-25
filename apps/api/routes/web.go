package routes

import (
	"net/http"

	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	authhttp "app/handlers/auth"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", func(*web.Request) *web.Response {
		return web.JSON(map[string]string{
			"name":    "Scholaris API",
			"version": "/api/v1/version",
		})
	})

	// Social login keeps its OAuth state in the session, so these routes belong
	// to the web middleware group rather than the stateless API prefix. They
	// share the per-IP "auth" throttle bucket with /api/v1/auth/*.
	route.Get("/auth/google", authhttp.Google).Middleware(throttle(20, "auth"))
	route.Get("/auth/google/callback", authhttp.GoogleCallback).Middleware(throttle(20, "auth"))

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
