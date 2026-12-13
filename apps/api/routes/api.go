package routes

import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	adminhttp "app/handlers/admin"
	authhttp "app/handlers/auth"
	"app/handlers/health"
	"app/handlers/scholarships"
	"app/middleware"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/version", version)
	route.Get("/health", health.Show)
	route.Get("/scholarships", scholarships.Index)

	route.Post("/auth/register", authhttp.Register)
	route.Post("/auth/login", authhttp.Login)
	route.Post("/auth/logout", authhttp.Logout).Middleware(auth.Via(authhttp.BearerToken))
	route.Get("/auth/google", authhttp.Google)
	route.Get("/auth/google/callback", authhttp.GoogleCallback)

	route.Prefix("/admin").
		Middleware(auth.Via(authhttp.BearerToken), web.MiddlewareFunc(middleware.RequireAdmin)).
		Get("/ping", adminhttp.Ping)
}

func version(*web.Request) *web.Response {
	return web.JSON(map[string]string{"laravel": laravel.Version})
}
