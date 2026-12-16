// Package me holds the authenticated profile and personal tracker handlers.
package me

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// meResource is the public representation of the signed-in user.
type meResource struct {
	ID     int64           `json:"id"`
	Name   string          `json:"name"`
	Email  string          `json:"email"`
	Locale string          `json:"locale"`
	Role   models.UserRole `json:"role"`
}

// UpdateMe is the profile update payload. Only the locale is editable for now.
type UpdateMe struct {
	Locale string `json:"locale"`
}

func (f *UpdateMe) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Locale, rule.Filled, rule.In("id", "en")),
	)
}

// current returns the authenticated user. The routes are guarded by
// middleware.RequireAuth, so a missing user is a programming error.
func current(r *web.Request) *models.User {
	return models.CurrentUser(r.Context())
}

// ProfileShow returns the signed-in user's profile.
func ProfileShow(r *web.Request) *web.Response {
	return web.JSON(map[string]any{"data": serializeMe(current(r))})
}

// ProfileUpdate changes the signed-in user's locale.
func ProfileUpdate(r *web.Request) *web.Response {
	user := current(r)

	form, err := r.Validate[UpdateMe]()
	if err != nil {
		return web.Fail(err)
	}

	if form.Locale != "" {
		if err := model.Update(r, user, db.Values{"locale": form.Locale}); err != nil {
			return web.Fail(err)
		}
	}

	return web.JSON(map[string]any{"data": serializeMe(user)})
}

func serializeMe(user *models.User) meResource {
	return meResource{
		ID:     user.ID,
		Name:   user.Name,
		Email:  user.Email,
		Locale: user.Locale,
		Role:   user.Role,
	}
}
