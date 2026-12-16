package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/postgres"
	"go.laravel.com/middleware"

	"app/commands"
	"app/database/migrations"
	"app/database/schema"
	"app/database/seeders"
	"app/jobs"
	"app/listeners"
	"app/routes"
	"app/services"
)

// defaultTrustedProxies are the reverse proxies whose X-Forwarded-* headers the
// application trusts when APP_TRUSTED_PROXIES is unset. nginx on the same host
// connects from loopback (deploy/nixos/scholaris.nix proxies to 127.0.0.1), so
// trusting loopback restores the visitor address that the rate limiter keys on.
// Trusting nothing collapses every visitor behind nginx to 127.0.0.1 and shares
// one rate-limit bucket across the whole internet.
var defaultTrustedProxies = []string{"127.0.0.1", "::1"}

// defaultAllowedOrigins are the browser origins allowed to call the API when
// APP_CORS_ORIGINS is unset: the Expo web dev server. A deployed instance serves
// the web app and the API from one origin, so it needs no cross-origin access.
var defaultAllowedOrigins = []string{
	"http://localhost:8081",
	"http://127.0.0.1:8081",
}

func Options() laravel.Options {
	var trustedProxies []string
	var allowedOrigins []string

	return laravel.Options{
		Routes: laravel.Routes{
			Web:       routes.Web,
			API:       routes.API,
			APIPrefix: "/api/v1",
			Channels:  routes.Channels,
			Health:    "/up",
		},
		Drivers:    []db.Driver{postgres.Driver},
		Migrations: migrations.All,
		Schema:     schema.Dumps,
		Seeders:    seeders.All,

		Commands:  commands.All,
		Schedule:  commands.Schedule,
		Listeners: listeners.All,
		Jobs:      jobs.All,

		Services: laravel.BuildServices(services.New),

		// Read the edge settings from the environment here because only Configure
		// receives the environment; Middleware runs afterwards and applies them.
		Configure: func(_ *config.Config, env *config.Env) {
			trustedProxies = env.List("APP_TRUSTED_PROXIES")
			if len(trustedProxies) == 0 {
				trustedProxies = defaultTrustedProxies
			}

			allowedOrigins = env.List("APP_CORS_ORIGINS")
			if len(allowedOrigins) == 0 {
				allowedOrigins = defaultAllowedOrigins
			}
		},
		Middleware: func(m *laravel.Middleware, _ *config.Config) {
			m.Proxies = trustedProxies
			m.Replace(middleware.HandleCORS{AllowedOrigins: allowedOrigins})
		},
	}
}
