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
	"app/handlers/meta"
	"app/handlers/scholarships"
	"app/middleware"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/version", version)
	route.Get("/health", health.Show)
	route.Get("/scholarships", scholarships.Index)
	route.Get("/scholarships/{slug}", scholarships.Show)
	route.Get("/meta/filters", meta.Filters)

	route.Post("/auth/register", authhttp.Register)
	route.Post("/auth/login", authhttp.Login)
	route.Post("/auth/logout", authhttp.Logout).Middleware(auth.Via(authhttp.BearerToken))
	route.Get("/auth/google", authhttp.Google)
	route.Get("/auth/google/callback", authhttp.GoogleCallback)

	admin := route.Prefix("/admin").
		Middleware(auth.Via(authhttp.BearerToken), web.MiddlewareFunc(middleware.RequireAdmin))

	admin.Get("/ping", adminhttp.Ping)

	admin.Get("/scholarships", adminhttp.Index)
	admin.Post("/scholarships", adminhttp.Store)
	admin.Get("/scholarships/{id}", adminhttp.Show)
	admin.Put("/scholarships/{id}", adminhttp.Update)
	admin.Delete("/scholarships/{id}", adminhttp.Destroy)
	admin.Post("/scholarships/{id}/verify", adminhttp.Verify)
	admin.Patch("/scholarships/{id}/stale", adminhttp.Stale)

	admin.Get("/scholarships/{id}/documents", adminhttp.DocumentsIndex)
	admin.Post("/scholarships/{id}/documents", adminhttp.DocumentsStore)
	admin.Put("/documents/{id}", adminhttp.DocumentsUpdate)
	admin.Delete("/documents/{id}", adminhttp.DocumentsDestroy)

	admin.Get("/scholarships/{id}/steps", adminhttp.StepsIndex)
	admin.Post("/scholarships/{id}/steps", adminhttp.StepsStore)
	admin.Put("/steps/{id}", adminhttp.StepsUpdate)
	admin.Delete("/steps/{id}", adminhttp.StepsDestroy)

	admin.Get("/scholarships/{id}/timeline", adminhttp.TimelineIndex)
	admin.Post("/scholarships/{id}/timeline", adminhttp.TimelineStore)
	admin.Put("/timeline/{id}", adminhttp.TimelineUpdate)
	admin.Delete("/timeline/{id}", adminhttp.TimelineDestroy)

	admin.Get("/sources", adminhttp.SourcesIndex)
	admin.Post("/sources", adminhttp.SourcesStore)
	admin.Put("/sources/{id}", adminhttp.SourcesUpdate)
	admin.Delete("/sources/{id}", adminhttp.SourcesDestroy)
}

func version(*web.Request) *web.Response {
	return web.JSON(map[string]string{"laravel": laravel.Version})
}
