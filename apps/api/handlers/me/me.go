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
	ID               int64           `json:"id"`
	Name             string          `json:"name"`
	Email            string          `json:"email"`
	Locale           string          `json:"locale"`
	Role             models.UserRole `json:"role"`
	RemindersEnabled bool            `json:"reminders_enabled"`
	ReminderOffsets  []int           `json:"reminder_offsets"`
}

// UpdateMe is the profile update payload. Every field is optional; only the
// fields the request sends are written.
type UpdateMe struct {
	Locale           validation.Sometimes[string] `json:"locale"`
	RemindersEnabled validation.Sometimes[bool]   `json:"reminders_enabled"`
	ReminderOffsets  validation.Sometimes[[]int]  `json:"reminder_offsets"`
}

func (f *UpdateMe) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Locale, rule.Filled, rule.In("id", "en")),
		rule.Field(&f.ReminderOffsets,
			rule.Required,
			rule.Min(1),
			rule.Max(8),
			rule.Each(rule.Between(0, 8760)),
		),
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

// ProfileUpdate changes the signed-in user's locale and reminder preferences.
func ProfileUpdate(r *web.Request) *web.Response {
	user := current(r)

	var form UpdateMe
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	values := db.Values{
		"locale":            form.Locale,
		"reminders_enabled": form.RemindersEnabled,
	}
	if offsets, ok := form.ReminderOffsets.Get(); ok {
		values["reminder_offsets"] = db.NewJSON(models.NormalizeReminderOffsets(offsets))
	}

	if err := model.Update(r, user, values); err != nil {
		return web.Fail(err)
	}

	updated, err := model.Find[models.User](r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": serializeMe(&updated)})
}

func serializeMe(user *models.User) meResource {
	return meResource{
		ID:               user.ID,
		Name:             user.Name,
		Email:            user.Email,
		Locale:           user.Locale,
		Role:             user.Role,
		RemindersEnabled: user.RemindersEnabled,
		ReminderOffsets:  user.ReminderOffsetList(),
	}
}
