package auth

import (
	"cmp"
	"database/sql"
	"errors"
	"log/slog"
	"net/url"
	"strings"

	"go.laravel.com/auth/social"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
)

// googleReturnToKey holds the validated return_to in the session between the
// redirect and the provider's callback, because the callback URL registered
// with Google cannot carry it.
const googleReturnToKey = "_google.return_to"

// Google starts the Google OAuth flow and sends the visitor to Google's account
// chooser. The return_to is validated against the web app's origin so the
// callback cannot be turned into an open redirect.
func Google(r *web.Request) *web.Response {
	r.Session().Put(googleReturnToKey, allowReturnTo(r))

	return social.RedirectWith(r, social.Google, social.Options{
		Params: url.Values{"prompt": {"select_account"}},
	})
}

// GoogleCallback receives Google's redirect, finds or creates the local
// account, and sends the visitor back to the web app with a bearer token in the
// URL fragment, which never reaches the server or nginx logs.
func GoogleCallback(r *web.Request) *web.Response {
	returnTo := returnToFrom(r)

	profile, err := social.User(r, social.Google)
	switch {
	case errors.Is(err, social.ErrDenied):
		return googleRedirect(returnTo, "error=cancelled")
	case errors.Is(err, social.ErrInvalidState):
		return googleRedirect(returnTo, "error=expired")
	case err != nil:
		var providerErr *social.ProviderError
		if errors.As(err, &providerErr) {
			slog.WarnContext(r, "google login failed", "reason", providerErr.Reason)
		} else {
			slog.WarnContext(r, "google login failed", "error", err)
		}

		return googleRedirect(returnTo, "error=provider")
	}

	email := profile.VerifiedEmail()
	if email == "" {
		return googleRedirect(returnTo, "error=unverified")
	}

	user, err := findOrCreateGoogleUser(r, profile, email)
	if err != nil {
		return web.Fail(err)
	}

	token, err := Issue(r, user, "api")
	if err != nil {
		return web.Fail(err)
	}

	return googleRedirect(returnTo, "token="+token.PlainText)
}

// findOrCreateGoogleUser matches a returning account by its Google ID, links an
// existing password account with the same verified email, or creates a new one.
// Linking never touches the password: Scholaris has no password-reset flow, so
// dropping it would lock the owner out for good.
func findOrCreateGoogleUser(r *web.Request, profile *social.Profile, email string) (*models.User, error) {
	linked, err := model.Query[models.User]().WhereEq("google_id", profile.ID).First(r)
	if err == nil {
		return &linked, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}

	user, err := model.Query[models.User]().WhereEq("email", email).First(r)
	if errors.Is(err, sql.ErrNoRows) {
		now := date.Now(r)
		user = models.User{
			Name:            cmp.Or(profile.Name, email),
			Email:           email,
			Locale:          "id",
			Role:            models.RoleUser,
			GoogleID:        &profile.ID,
			EmailVerifiedAt: &now,
		}

		return &user, model.Create(r, &user)
	}
	if err != nil {
		return nil, err
	}

	values := db.Values{"google_id": profile.ID}
	if user.EmailVerifiedAt == nil {
		values["email_verified_at"] = date.Now(r)
	}

	if err := model.Update(r, &user, values); err != nil {
		return nil, err
	}

	user.GoogleID = &profile.ID

	return &user, nil
}

// allowReturnTo returns the requested return_to only when it is the web app's
// own origin or a path beneath it, and the web origin otherwise.
func allowReturnTo(r *web.Request) string {
	origin := webOrigin(r)
	if origin == "" {
		return ""
	}

	requested := r.URL.Query().Get("return_to")
	if requested == origin || strings.HasPrefix(requested, origin+"/") {
		return requested
	}

	return origin
}

// returnToFrom pulls the validated return_to recorded by Google. A callback
// without one, such as a replayed or typed URL, falls back to the web origin.
func returnToFrom(r *web.Request) string {
	returnTo, _ := r.Session().Pull[string](googleReturnToKey)
	if returnTo != "" {
		return returnTo
	}

	return webOrigin(r)
}

func webOrigin(r *web.Request) string {
	return strings.TrimRight(services.From(r).WebURL, "/")
}

// googleRedirect sends the visitor back to the web app with a fragment, so the
// token stays out of the query string and therefore out of server logs.
func googleRedirect(returnTo, fragment string) *web.Response {
	if returnTo == "" {
		returnTo = "/"
	}

	return web.Redirect(returnTo + "#" + fragment)
}
