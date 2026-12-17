package me

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/SherClockHolmes/webpush-go"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// maxPushTokenLength bounds a stored token. A web push token is a browser
// PushSubscription serialised as JSON, which runs past 255 characters, so the
// Expo-sized 500 is raised to 2000.
const maxPushTokenLength = 2000

// StorePushToken is the registration payload for an Expo device token or a web
// push subscription.
type StorePushToken struct {
	Token    string              `json:"token"`
	Platform models.PushPlatform `json:"platform"`
}

func (f *StorePushToken) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Token, rule.Required, rule.Min(10), rule.Max(maxPushTokenLength)),
		rule.Field(&f.Platform, rule.Required, rule.In(
			models.PlatformIOS,
			models.PlatformAndroid,
			models.PlatformWeb,
		)),
	)
}

// DestroyPushToken is the unregistration payload. An unknown token answers 404.
type DestroyPushToken struct {
	Token string `json:"token"`
}

func (f *DestroyPushToken) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Token, rule.Required, rule.Min(10), rule.Max(maxPushTokenLength)))
}

// pushTokenResource is the public representation of a stored push token.
type pushTokenResource struct {
	ID        int64               `json:"id"`
	Token     string              `json:"token"`
	Platform  models.PushPlatform `json:"platform"`
	CreatedAt time.Time           `json:"created_at"`
}

// PushTokenStore registers an Expo device token or a web push subscription for
// the signed-in user. Registering the same token again is idempotent and only
// refreshes its platform.
func PushTokenStore(r *web.Request) *web.Response {
	user := current(r)

	form, err := r.Validate[StorePushToken]()
	if err != nil {
		return web.Fail(err)
	}

	// A web token is stored verbatim as the subscription JSON that webpush.Subscription
	// unmarshals. Rejecting anything else here keeps a malformed row from failing
	// later at send time.
	if form.Platform == models.PlatformWeb {
		if err := validateWebSubscription(form.Token); err != nil {
			return web.Invalid("token", "A web push token must be a subscription with endpoint, keys.p256dh and keys.auth.")
		}
	}

	// An Expo token identifies one installation, so it belongs to one account.
	// Moving it to the caller stops a second account from receiving somebody
	// else's reminders on the same device.
	if _, err := model.Query[models.PushToken]().
		WhereEq("token", form.Token).
		WhereNe("user_id", user.ID).
		Delete(r); err != nil {
		return web.Fail(err)
	}

	// The unique index on (user_id, token) makes this safe when two requests
	// register the same token at once: the loser gets the winner's row.
	token, created, err := model.UpdateOrCreate[models.PushToken](r,
		db.Values{"user_id": user.ID, "token": form.Token},
		db.Values{"platform": form.Platform},
	)
	if err != nil {
		return web.Fail(err)
	}

	if created {
		return web.Created(map[string]any{"data": serializePushToken(&token)})
	}

	return web.JSON(map[string]any{"data": serializePushToken(&token)})
}

// PushTokenIndex lists the signed-in user's stored push tokens.
func PushTokenIndex(r *web.Request) *web.Response {
	tokens, err := model.Query[models.PushToken]().
		WhereEq("user_id", current(r).ID).
		OrderByDesc("created_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	data := make([]pushTokenResource, 0, len(tokens))
	for i := range tokens {
		data = append(data, serializePushToken(&tokens[i]))
	}

	return web.JSON(map[string]any{"data": data})
}

// PushTokenDestroy removes one of the signed-in user's push tokens. A token the
// user never registered answers 404.
func PushTokenDestroy(r *web.Request) *web.Response {
	form, err := r.Validate[DestroyPushToken]()
	if err != nil {
		return web.Fail(err)
	}

	deleted, err := model.Query[models.PushToken]().
		WhereEq("user_id", current(r).ID).
		WhereEq("token", form.Token).
		Delete(r)
	if err != nil {
		return web.Fail(err)
	}
	if deleted == 0 {
		return web.Abort(http.StatusNotFound)
	}

	return web.NoContent()
}

func serializePushToken(token *models.PushToken) pushTokenResource {
	return pushTokenResource{
		ID:        token.ID,
		Token:     token.Token,
		Platform:  token.Platform,
		CreatedAt: token.CreatedAt,
	}
}

// validateWebSubscription reports whether token is a push subscription with the
// endpoint and keys web push needs.
func validateWebSubscription(token string) error {
	var subscription webpush.Subscription
	if err := json.Unmarshal([]byte(token), &subscription); err != nil {
		return err
	}

	if subscription.Endpoint == "" || subscription.Keys.P256dh == "" || subscription.Keys.Auth == "" {
		return errors.New("the subscription is missing endpoint, keys.p256dh or keys.auth")
	}

	return nil
}
