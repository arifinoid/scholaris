package feature_test

import (
	"fmt"
	"strings"
	"testing"
	"time"

	"go.laravel.com/laraveltest"
	"go.laravel.com/webtest"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestAuthEndpointsAreThrottledPerIP(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	credentials := map[string]any{"email": user.Email, "password": "password"}

	for range 20 {
		client.PostJSON("/api/v1/auth/login", credentials).AssertOK()
	}

	client.PostJSON("/api/v1/auth/login", credentials).
		AssertTooManyRequests().
		AssertHeaderPresent("Retry-After").
		AssertHeader("X-RateLimit-Remaining", "0")

	client.Travel(time.Minute)

	client.PostJSON("/api/v1/auth/login", credentials).AssertOK()
}

func TestGoogleAuthSharesTheAuthThrottleBucket(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	credentials := map[string]any{"email": user.Email, "password": "password"}

	for range 20 {
		client.PostJSON("/api/v1/auth/login", credentials).AssertOK()
	}

	// The web Google routes count against the same per-IP "auth" bucket as the
	// API auth routes, so a client cannot reset the limit by switching paths.
	client.Get("/auth/google").AssertTooManyRequests()
}

func TestAuthThrottleIsIsolatedPerIP(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	credentials := map[string]any{"email": user.Email, "password": "password"}

	for range 20 {
		client.PostJSON("/api/v1/auth/login", credentials).AssertOK()
	}

	client.PostJSON("/api/v1/auth/login", credentials).AssertTooManyRequests()

	client.WithIP("203.0.113.7").PostJSON("/api/v1/auth/login", credentials).AssertOK()
}

func TestFailedLoginsAreThrottledPerEmailAndIP(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	for range 5 {
		client.PostJSON("/api/v1/auth/login", map[string]any{
			"email":    user.Email,
			"password": "wrong-password",
		}).AssertUnauthorized()
	}

	client.PostJSON("/api/v1/auth/login", map[string]any{
		"email":    user.Email,
		"password": "password",
	}).
		AssertTooManyRequests().
		AssertHeaderPresent("Retry-After").
		AssertJSONPathWhere("message", func(message string) bool {
			return strings.Contains(message, "seconds")
		})

	client.PostJSON("/api/v1/auth/login", map[string]any{
		"email":    "someone-else@example.com",
		"password": "wrong-password",
	}).AssertUnauthorized()
}

func TestMeWritesAreThrottledPerUser(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	authed := client.ActingAs(&user)

	for range 120 {
		authed.PatchJSON("/api/v1/me", map[string]any{"locale": "en"}).AssertOK()
	}

	authed.PatchJSON("/api/v1/me", map[string]any{"locale": "en"}).
		AssertTooManyRequests().
		AssertHeader("X-RateLimit-Remaining", "0")

	other := client.Create(factories.User)
	client.ActingAs(&other).PatchJSON("/api/v1/me", map[string]any{"locale": "en"}).AssertOK()
}

func TestDocumentUploadsAreThrottledPerUser(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk())
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	created := client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
	}).AssertCreated()
	application := created.JSON[map[string]any]()["data"].(map[string]any)
	documentID := int64(application["documents"].([]any)[0].(map[string]any)["id"].(float64))
	path := fmt.Sprintf("/api/v1/me/documents/%d/upload", documentID)

	for range 30 {
		client.Upload(path, nil, webtest.FakeImage("file", "passport.png", 8, 8)).AssertOK()
	}

	client.Upload(path, nil, webtest.FakeImage("file", "passport.png", 8, 8)).AssertTooManyRequests()
}

func TestAdminEndpointsAreThrottledPerUser(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User, func(u *models.User) { u.Role = models.RoleAdmin })
	authed := client.ActingAs(&admin)

	for range 120 {
		authed.GetJSON("/api/v1/admin/ping").AssertOK()
	}

	authed.GetJSON("/api/v1/admin/ping").AssertTooManyRequests()
}

func TestReportsAreThrottledPerUser(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)
	user := client.Create(factories.User)
	authed := client.WithToken(loginToken(t, client, user.Email))

	path := fmt.Sprintf("/api/v1/scholarships/%d/report", scholarshipID)
	body := map[string]any{"field": "name", "message": "The scholarship name is misspelled."}

	authed.PostJSON(path, body).AssertCreated()

	// The throttle counts every request that reaches it, including the repeats
	// the handler answers with a 409.
	for range 29 {
		authed.PostJSON(path, body).AssertConflict()
	}

	authed.PostJSON(path, body).
		AssertTooManyRequests().
		AssertHeader("X-RateLimit-Remaining", "0")

	// The limit belongs to the caller, so another user is unaffected.
	other := client.Create(factories.User)
	client.WithToken(loginToken(t, client, other.Email)).PostJSON(path, body).AssertCreated()
}

func TestClientIPComesFromTheTrustedProxyHeader(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	credentials := map[string]any{"email": user.Email, "password": "password"}

	// The request reaches the app from loopback, which the app trusts as a
	// proxy, so X-Forwarded-For supplies the visitor's address. Without proxy
	// trust both addresses would collapse to loopback and share one bucket.
	fromProxy := client.WithIP("127.0.0.1")

	for range 20 {
		fromProxy.WithHeader("X-Forwarded-For", "203.0.113.7").
			PostJSON("/api/v1/auth/login", credentials).
			AssertOK()
	}

	fromProxy.WithHeader("X-Forwarded-For", "203.0.113.7").
		PostJSON("/api/v1/auth/login", credentials).
		AssertTooManyRequests()

	fromProxy.WithHeader("X-Forwarded-For", "198.51.100.9").
		PostJSON("/api/v1/auth/login", credentials).
		AssertOK()
}

func TestPublicReadsAreNeverThrottled(t *testing.T) {
	client := tests.New(t)

	for range 250 {
		client.GetJSON("/api/v1/scholarships").AssertOK()
		client.Get("/up").AssertOK()
	}

	client.GetJSON("/api/v1/scholarships").AssertOK().AssertHeaderMissing("X-RateLimit-Limit")
	client.Get("/up").AssertOK().AssertHeaderMissing("X-RateLimit-Limit")
}
