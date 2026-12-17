package meta

import (
	"go.laravel.com/web"

	"app/services"
)

// Push reports whether web push is available and, when it is, the VAPID public
// key the browser subscribes with. The public key is not a secret — it is the
// applicationServerKey the push manager needs — but it is only published when
// both VAPID keys are configured, so a half-configured deployment hides the
// client UI instead of failing every subscription.
func Push(r *web.Request) *web.Response {
	svc := services.From(r)

	publicKey := ""
	if svc.WebPushEnabled {
		publicKey = svc.VapidPublicKey
	}

	return web.JSON(map[string]any{
		"data": map[string]any{
			"enabled":    svc.WebPushEnabled,
			"public_key": publicKey,
		},
	})
}
