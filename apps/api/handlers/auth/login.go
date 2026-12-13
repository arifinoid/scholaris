package auth

import (
	"go.laravel.com/auth"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// LoginInput is the email/password sign-in payload.
type LoginInput struct {
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
}

func (f *LoginInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required),
	)
}

// Login verifies credentials and returns an API token.
func Login(r *web.Request) *web.Response {
	form, err := r.Validate[LoginInput]()
	if err != nil {
		return web.Fail(err)
	}

	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		return web.Fail(auth.ErrUnauthenticated)
	}

	token, err := Issue(r, user, "api")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{
		"user":  user,
		"token": token.PlainText,
	})
}
