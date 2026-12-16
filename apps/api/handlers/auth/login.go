package auth

import (
	"errors"
	"fmt"
	"math"
	"net/http"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/rate"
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

// failedLogins caps wrong-password attempts per email address and client IP.
var failedLogins = rate.PerMinute(5)

// Login verifies credentials and returns an API token.
func Login(r *web.Request) *web.Response {
	form, err := r.Validate[LoginInput]()
	if err != nil {
		return web.Fail(err)
	}

	key := "login:" + strings.ToLower(form.Email) + "|" + r.IP()

	if _, err := rate.Check(r, key, failedLogins); err != nil {
		if tooMany, ok := errors.AsType[*rate.TooManyAttemptsError](err); ok {
			return web.Fail(loginThrottle(tooMany))
		}

		return web.Fail(err)
	}

	user, err := auth.Validate[models.User](r, form.Email, form.Password)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		if err := rate.Hit(r, key, failedLogins); err != nil {
			return web.Fail(err)
		}

		return web.Fail(auth.ErrUnauthenticated)
	}

	if err := rate.Clear(r, key); err != nil {
		return web.Fail(err)
	}

	token, err := Issue(r, user, "api")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{
		"user":  user.Resource(),
		"token": token.PlainText,
	})
}

// loginThrottle keeps the 429 status and rate-limit headers while naming the
// wait in the visitor-facing message.
func loginThrottle(tooMany *rate.TooManyAttemptsError) error {
	seconds := max(int(math.Ceil(tooMany.RetryAfter.Seconds())), 1)

	return &web.Error{
		Status:  http.StatusTooManyRequests,
		Message: fmt.Sprintf("Too many login attempts. Please try again in %d seconds.", seconds),
		Err:     tooMany,
	}
}
