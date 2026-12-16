package feature_test

import (
	"net/http"
	"testing"

	"go.laravel.com/laraveltest"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestUsersCanRegisterAndReceiveAToken(t *testing.T) {
	client := tests.New(t)

	client.PostJSON("/api/v1/auth/register", map[string]any{
		"name":                  "Test User",
		"email":                 "test@example.com",
		"password":              "password123",
		"password_confirmation": "password123",
	}).AssertCreated().AssertJSONPathWhere("token", func(token string) bool { return token != "" })
}

func TestUsersCanLogInWithValidCredentials(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.PostJSON("/api/v1/auth/login", map[string]any{
		"email":    user.Email,
		"password": "password",
	}).AssertOK().AssertJSONPathWhere("token", func(token string) bool { return token != "" })
}

func TestLoginReturnsTheSameUserShapeAsTheProfile(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	loggedIn := client.PostJSON("/api/v1/auth/login", map[string]any{
		"email":    user.Email,
		"password": "password",
	}).AssertOK()

	// Login and GET /me return one shape, without the account bookkeeping the
	// full model would carry.
	loggedIn.AssertExactJSONStructure(map[string]any{
		"user":  []any{"id", "name", "email", "locale", "role", "reminders_enabled", "reminder_offsets"},
		"token": nil,
	})

	client.WithToken(loggedIn.JSON[map[string]any]()["token"].(string)).
		GetJSON("/api/v1/me").
		AssertOK().
		AssertExactJSONStructure(map[string]any{
			"data": []any{"id", "name", "email", "locale", "role", "reminders_enabled", "reminder_offsets"},
		})
}

func TestInvalidCredentialsAreRejected(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.PostJSON("/api/v1/auth/login", map[string]any{
		"email":    user.Email,
		"password": "wrong-password",
	}).AssertUnauthorized()
}

func TestAdminRoutesRequireAMatchingRole(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/admin/ping").AssertUnauthorized()

	user := client.Create(factories.User)
	client.WithToken(loginToken(t, client, user.Email)).
		GetJSON("/api/v1/admin/ping").
		AssertForbidden()

	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	client.WithToken(loginToken(t, client, admin.Email)).
		GetJSON("/api/v1/admin/ping").
		AssertOK().
		AssertJSONPath("message", "admin")
}

func TestLoggingOutRevokesTheToken(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	token := loginToken(t, client, user.Email)

	client.WithToken(token).Post("/api/v1/auth/logout", nil).AssertOK()
	client.WithToken(token).GetJSON("/api/v1/admin/ping").AssertUnauthorized()
}

func TestGoogleOAuthIsAPlaceholder(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/auth/google").AssertStatus(http.StatusNotImplemented)
	client.GetJSON("/api/v1/auth/google/callback").AssertStatus(http.StatusNotImplemented)
}

func loginToken(t *testing.T, client *laraveltest.Client, email string) string {
	t.Helper()

	body := client.PostJSON("/api/v1/auth/login", map[string]any{
		"email":    email,
		"password": "password",
	}).AssertOK().JSON[map[string]any]()

	token, _ := body["token"].(string)
	if token == "" {
		t.Fatal("login did not return a token")
	}

	return token
}
