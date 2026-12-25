package services

import (
	"context"
	"log/slog"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

// DefaultExpoPushURL is Expo's push send endpoint.
const DefaultExpoPushURL = "https://exp.host/--/api/v2/push/send"

type Services struct {
	ExpoPushURL     string
	ExpoPushEnabled bool

	VapidPublicKey  string
	VapidPrivateKey string
	VapidSubject    string
	WebPushEnabled  bool

	// WebURL is the web app's origin, used to validate Google login's
	// return_to. It falls back to APP_URL when APP_WEB_URL is not set.
	WebURL string
}

func New(env *config.Env, app *laravel.App) Services {
	publicKey := env.String("VAPID_PUBLIC_KEY", "")
	privateKey := env.String("VAPID_PRIVATE_KEY", "")
	subject := env.String("VAPID_SUBJECT", "")
	webRequested := env.Bool("WEB_PUSH_ENABLED", true)
	webEnabled := webRequested && publicKey != "" && privateKey != ""

	// A half-configured VAPID setup disables the channel instead of failing
	// every reminder: web push is only one of the two transports, and a missing
	// key must not take native push down with it.
	if webRequested && !webEnabled {
		slog.Warn("services: WEB_PUSH_ENABLED is true but VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY is missing; web push is disabled")
	}

	if webEnabled && subject == "" {
		slog.Warn("services: VAPID_SUBJECT is not set; web push will send an empty mailto: subject, which push services may reject")
	}

	return Services{
		ExpoPushURL:     env.String("EXPO_PUSH_URL", DefaultExpoPushURL),
		ExpoPushEnabled: env.Bool("EXPO_PUSH_ENABLED", true),

		VapidPublicKey:  publicKey,
		VapidPrivateKey: privateKey,
		VapidSubject:    subject,
		WebPushEnabled:  webEnabled,

		WebURL: env.String("APP_WEB_URL", env.String("APP_URL", "")),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
