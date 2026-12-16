package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

// DefaultExpoPushURL is Expo's push send endpoint.
const DefaultExpoPushURL = "https://exp.host/--/api/v2/push/send"

type Services struct {
	ExpoPushURL     string
	ExpoPushEnabled bool
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		ExpoPushURL:     env.String("EXPO_PUSH_URL", DefaultExpoPushURL),
		ExpoPushEnabled: env.Bool("EXPO_PUSH_ENABLED", true),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
