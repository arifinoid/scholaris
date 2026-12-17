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
	mehttp "app/handlers/me"
	"app/handlers/meta"
	"app/handlers/scholarships"
	"app/middleware"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/version", version)
	route.Get("/health", health.Show)
	route.Get("/scholarships", scholarships.Index)
	route.Get("/scholarships/{slug}", scholarships.Show)
	route.Post("/scholarships/{id}/report", mehttp.ReportStore).
		Middleware(
			auth.Via(authhttp.BearerToken),
			web.MiddlewareFunc(middleware.RequireAuth),
			throttle(30, "reports"),
		)
	route.Get("/meta/filters", meta.Filters)
	route.Get("/meta/push", meta.Push)

	authn := route.Prefix("/auth").Middleware(throttle(20, "auth"))
	authn.Post("/register", authhttp.Register)
	authn.Post("/login", authhttp.Login)
	authn.Post("/logout", authhttp.Logout).Middleware(auth.Via(authhttp.BearerToken))
	authn.Get("/google", authhttp.Google)
	authn.Get("/google/callback", authhttp.GoogleCallback)

	me := route.Prefix("/me").
		Middleware(auth.Via(authhttp.BearerToken), web.MiddlewareFunc(middleware.RequireAuth))
	meWrites := me.Middleware(throttle(120, "me"))

	me.Get("/", mehttp.ProfileShow)
	meWrites.Patch("/", mehttp.ProfileUpdate)

	me.Get("/applications", mehttp.ApplicationIndex)
	meWrites.Post("/applications", mehttp.ApplicationStore)
	me.Get("/applications/{id}", mehttp.ApplicationShow)
	meWrites.Patch("/applications/{id}", mehttp.ApplicationUpdate)
	meWrites.Delete("/applications/{id}", mehttp.ApplicationDestroy)
	me.Get("/applications/{id}/documents", mehttp.ApplicationDocuments)

	me.Get("/documents/{id}", mehttp.DocumentShow)
	me.Get("/documents/{id}/download", mehttp.DocumentDownload)
	meWrites.Patch("/documents/{id}", mehttp.DocumentUpdate)
	uploads := meWrites.Middleware(throttle(30, "uploads"))
	uploads.Post("/documents/{id}/upload", mehttp.DocumentUpload)
	uploads.Delete("/documents/{id}/upload", mehttp.DocumentUploadDestroy)

	me.Get("/notifications", mehttp.NotificationIndex)
	meWrites.Post("/notifications/{id}/read", mehttp.NotificationRead)

	me.Get("/push-tokens", mehttp.PushTokenIndex)
	meWrites.Post("/push-tokens", mehttp.PushTokenStore)
	meWrites.Delete("/push-tokens", mehttp.PushTokenDestroy)

	admin := route.Prefix("/admin").
		Middleware(auth.Via(authhttp.BearerToken), web.MiddlewareFunc(middleware.RequireAdmin), throttle(120, "admin"))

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
	admin.Post("/sources/{id}/run", adminhttp.SourcesRun)

	admin.Get("/scrape-runs", adminhttp.ScrapeRunsIndex)
	admin.Get("/scrape-runs/{id}", adminhttp.ScrapeRunsShow)

	admin.Get("/reports", adminhttp.ReportsIndex)
	admin.Get("/reports/{id}", adminhttp.ReportsShow)
	admin.Patch("/reports/{id}", adminhttp.ReportsUpdate)
}

func version(*web.Request) *web.Response {
	return web.JSON(map[string]string{"laravel": laravel.Version})
}
