package feature_test

import (
	"encoding/hex"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"go.laravel.com/auth/social"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

const testWebOrigin = "https://scholaris.example"

func TestGoogleLoginCreatesANewUser(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"APP_WEB_URL": testWebOrigin}))
	google := client.FakeSocial(social.Google, &social.Profile{
		ID:            "google-123",
		Name:          "Taylor Otwell",
		Email:         "taylor@example.com",
		EmailVerified: true,
	})

	returnTo := testWebOrigin + "/auth/callback"
	google.Get("/auth/google?return_to=" + url.QueryEscape(returnTo)).
		AssertRedirect("https://social.fake/google/authorize")

	location := googleCallbackLocation(t, google)
	token, ok := strings.CutPrefix(location, returnTo+"#token=")
	if !ok {
		t.Fatalf("callback redirected to %q, want %q", location, returnTo+"#token=<token>")
	}
	if _, err := hex.DecodeString(token); err != nil || len(token) != 64 {
		t.Fatalf("callback issued token %q, want 64 hex characters", token)
	}

	user, err := model.Query[models.User]().WhereEq("email", "taylor@example.com").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if user.GoogleID == nil || *user.GoogleID != "google-123" {
		t.Fatalf("google_id = %v, want google-123", user.GoogleID)
	}
	if user.EmailVerifiedAt == nil {
		t.Fatal("email_verified_at is nil, want the provider's verification recorded")
	}
	if user.Name != "Taylor Otwell" || user.Locale != "id" || user.Role != models.RoleUser {
		t.Fatalf("created user = %q/%q/%q, want Taylor Otwell/id/user", user.Name, user.Locale, user.Role)
	}

	// The social token is interchangeable with a login token.
	client.WithToken(token).GetJSON("/api/v1/me").AssertOK()
}

func TestGoogleLoginMatchesAReturningUserByGoogleID(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"APP_WEB_URL": testWebOrigin}))
	googleID := "google-123"
	user := client.Create(factories.User, func(u *models.User) {
		u.Email = "returning@example.com"
		u.GoogleID = &googleID
	})

	google := client.FakeSocial(social.Google, &social.Profile{
		ID:            "google-123",
		Email:         "changed@example.com",
		EmailVerified: true,
	})
	google.Get("/auth/google").AssertRedirect("https://social.fake/google/authorize")

	location := googleCallbackLocation(t, google)
	if _, ok := strings.CutPrefix(location, testWebOrigin+"#token="); !ok {
		t.Fatalf("callback redirected to %q, want %q", location, testWebOrigin+"#token=<token>")
	}

	// A returning user is matched by Google ID, so their email stays as it was.
	reloaded, err := model.Find[models.User](client.Context(), user.ID)
	if err != nil {
		t.Fatal(err)
	}
	if reloaded.Email != "returning@example.com" {
		t.Fatalf("email = %q, want returning@example.com", reloaded.Email)
	}
	client.AssertDatabaseCount("users", 1)
}

func TestGoogleLoginLinksAnExistingPasswordAccountWithoutChangingItsPassword(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"APP_WEB_URL": testWebOrigin}))
	user := client.Create(factories.User, func(u *models.User) {
		u.Email = "owner@example.com"
		u.EmailVerifiedAt = nil
	})
	passwordBefore := user.Password

	google := client.FakeSocial(social.Google, &social.Profile{
		ID:            "google-456",
		Email:         "owner@example.com",
		EmailVerified: true,
	})
	google.Get("/auth/google").AssertRedirect("https://social.fake/google/authorize")

	location := googleCallbackLocation(t, google)
	if _, ok := strings.CutPrefix(location, testWebOrigin+"#token="); !ok {
		t.Fatalf("callback redirected to %q, want %q", location, testWebOrigin+"#token=<token>")
	}

	reloaded, err := model.Find[models.User](client.Context(), user.ID)
	if err != nil {
		t.Fatal(err)
	}
	if reloaded.Password != passwordBefore {
		t.Fatal("linking changed the password hash, want it left untouched")
	}
	if reloaded.GoogleID == nil || *reloaded.GoogleID != "google-456" {
		t.Fatalf("google_id = %v, want google-456", reloaded.GoogleID)
	}
	if reloaded.EmailVerifiedAt == nil {
		t.Fatal("linking an unverified account must record the provider's verification")
	}
	client.AssertDatabaseCount("users", 1)
}

func TestGoogleLoginRefusesAnUnverifiedEmail(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"APP_WEB_URL": testWebOrigin}))
	google := client.FakeSocial(social.Google, &social.Profile{
		ID:            "google-789",
		Email:         "stranger@example.com",
		EmailVerified: false,
	})
	google.Get("/auth/google").AssertRedirect("https://social.fake/google/authorize")

	if location := googleCallbackLocation(t, google); location != testWebOrigin+"#error=unverified" {
		t.Fatalf("callback redirected to %q, want %q", location, testWebOrigin+"#error=unverified")
	}
	client.AssertDatabaseEmpty("users")
}

func TestGoogleLoginDeniedRedirectsBackWithCancelled(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"APP_WEB_URL": testWebOrigin}))

	location := googleCallbackLocation(t, client.FakeSocialDenied(social.Google))
	if location != testWebOrigin+"#error=cancelled" {
		t.Fatalf("callback redirected to %q, want %q", location, testWebOrigin+"#error=cancelled")
	}
	client.AssertDatabaseEmpty("users")
}

func TestGoogleLoginRejectsAForeignReturnTo(t *testing.T) {
	foreign := []string{
		"https://evil.example/phish",
		"https://scholaris.example.evil.com/",
		"https://scholaris.example@example.com/",
		"/auth/callback",
	}

	for _, returnTo := range foreign {
		t.Run(returnTo, func(t *testing.T) {
			client := tests.New(t, laraveltest.Env(map[string]string{"APP_WEB_URL": testWebOrigin}))
			google := client.FakeSocial(social.Google, &social.Profile{
				ID:            "google-321",
				Email:         "user@example.com",
				EmailVerified: true,
			})

			google.Get("/auth/google?return_to=" + url.QueryEscape(returnTo)).
				AssertRedirect("https://social.fake/google/authorize")

			location := googleCallbackLocation(t, google)
			if strings.Contains(location, "evil.example") || strings.Contains(location, "example.com/") {
				t.Fatalf("callback redirected to %q, which carries the foreign return_to", location)
			}
			if _, ok := strings.CutPrefix(location, testWebOrigin+"#token="); !ok {
				t.Fatalf("callback redirected to %q, want the web origin fallback %q", location, testWebOrigin+"#token=<token>")
			}
		})
	}
}

func googleCallbackLocation(t *testing.T, client *laraveltest.Client) string {
	t.Helper()

	res := client.WithoutRedirects().Get("/auth/google/callback")
	res.AssertStatus(http.StatusFound)

	return res.Header.Get("Location")
}
