package me

import (
	"net/http"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// StorePushToken is the registration payload for an Expo push token.
type StorePushToken struct {
	Token    string              `json:"token"`
	Platform models.PushPlatform `json:"platform"`
}

func (f *StorePushToken) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Token, rule.Required, rule.Min(10), rule.Max(500)),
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
	return validation.For(f, rule.Field(&f.Token, rule.Required, rule.Min(10), rule.Max(500)))
}

// pushTokenResource is the public representation of a stored push token.
type pushTokenResource struct {
	ID        int64               `json:"id"`
	Token     string              `json:"token"`
	Platform  models.PushPlatform `json:"platform"`
	CreatedAt time.Time           `json:"created_at"`
}

// PushTokenStore registers an Expo push token for the signed-in user. Registering
// the same token again is idempotent and only refreshes its platform.
func PushTokenStore(r *web.Request) *web.Response {
	user := current(r)

	form, err := r.Validate[StorePushToken]()
	if err != nil {
		return web.Fail(err)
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
