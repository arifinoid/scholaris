package feature_test

import (
	"net/http"
	"strings"
	"testing"

	"app/database/factories"
	"app/tests"
)

func TestPushTokenRoutesRequireAToken(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/me/push-tokens").AssertUnauthorized()
	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    "expo-token-12345",
		"platform": "ios",
	}).AssertUnauthorized()
	client.DeleteJSON("/api/v1/me/push-tokens", map[string]any{
		"token": "expo-token-12345",
	}).AssertUnauthorized()
}

func TestUsersCanRegisterListAndUnregisterTheirOwnPushTokens(t *testing.T) {
	client := tests.New(t)

	user := client.Create(factories.User)
	other := client.Create(factories.User)
	userToken := loginToken(t, client, user.Email)
	otherToken := loginToken(t, client, other.Email)

	client.WithToken(userToken).PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    "expo-token-12345",
		"platform": "ios",
	}).AssertCreated().
		AssertJSONPath("data.token", "expo-token-12345").
		AssertJSONPath("data.platform", "ios")

	// Registering the same token again does not create a duplicate, and it
	// refreshes the platform the token is stored with.
	client.WithToken(userToken).PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    "expo-token-12345",
		"platform": "android",
	}).AssertOK().AssertJSONPath("data.platform", "android")

	client.AssertDatabaseCount("push_tokens", 1)

	client.WithToken(userToken).PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    webSubscription(t, "https://push.example.com/sub/web"),
		"platform": "web",
	}).AssertCreated()

	client.WithToken(userToken).GetJSON("/api/v1/me/push-tokens").
		AssertOK().
		AssertJSONCount("data", 2)

	client.WithToken(otherToken).GetJSON("/api/v1/me/push-tokens").
		AssertOK().
		AssertJSONCount("data", 0)

	// Another user cannot unregister a token they do not own.
	client.WithToken(otherToken).DeleteJSON("/api/v1/me/push-tokens", map[string]any{
		"token": "expo-token-12345",
	}).AssertNotFound()

	// An unknown token is a 404.
	client.WithToken(userToken).DeleteJSON("/api/v1/me/push-tokens", map[string]any{
		"token": "missing-token-999",
	}).AssertNotFound()

	client.WithToken(userToken).DeleteJSON("/api/v1/me/push-tokens", map[string]any{
		"token": "expo-token-12345",
	}).AssertNoContent()

	client.AssertDatabaseCount("push_tokens", 1)
	client.AssertDatabaseMissing("push_tokens", map[string]any{"token": "expo-token-12345"})
}

func TestRegisteringATokenMovesItToTheCurrentUser(t *testing.T) {
	client := tests.New(t)

	first := client.Create(factories.User)
	second := client.Create(factories.User)
	firstToken := loginToken(t, client, first.Email)
	secondToken := loginToken(t, client, second.Email)

	// A device token identifies one installation, so the account that registers
	// it last owns it: the first account stops receiving reminders there.
	client.WithToken(firstToken).PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    "expo-token-shared-device",
		"platform": "ios",
	}).AssertCreated()

	client.WithToken(secondToken).PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    "expo-token-shared-device",
		"platform": "android",
	}).AssertCreated()

	client.AssertDatabaseCount("push_tokens", 1)

	client.WithToken(firstToken).GetJSON("/api/v1/me/push-tokens").
		AssertOK().
		AssertJSONCount("data", 0)

	client.WithToken(secondToken).GetJSON("/api/v1/me/push-tokens").
		AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.platform", "android")
}

func TestPushTokenRegistrationValidatesThePayload(t *testing.T) {
	client := tests.New(t)

	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    "short",
		"platform": "ios",
	}).AssertStatus(http.StatusUnprocessableEntity)

	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    strings.Repeat("x", 2001),
		"platform": "ios",
	}).AssertStatus(http.StatusUnprocessableEntity)

	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    "expo-token-12345",
		"platform": "desktop",
	}).AssertStatus(http.StatusUnprocessableEntity)

	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"platform": "ios",
	}).AssertStatus(http.StatusUnprocessableEntity)

	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token": "expo-token-12345",
	}).AssertStatus(http.StatusUnprocessableEntity)

	client.DeleteJSON("/api/v1/me/push-tokens", map[string]any{}).
		AssertStatus(http.StatusUnprocessableEntity)

	client.AssertDatabaseEmpty("push_tokens")
}

func TestWebPushTokenMustBeASubscription(t *testing.T) {
	client := tests.New(t)

	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	// Not JSON at all.
	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    "not-a-subscription",
		"platform": "web",
	}).AssertStatus(http.StatusUnprocessableEntity)

	// Missing the push keys.
	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    `{"endpoint":"https://push.example.com/sub/missing-keys"}`,
		"platform": "web",
	}).AssertStatus(http.StatusUnprocessableEntity)

	// Missing the endpoint.
	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    `{"keys":{"p256dh":"abc","auth":"def"}}`,
		"platform": "web",
	}).AssertStatus(http.StatusUnprocessableEntity)

	client.AssertDatabaseEmpty("push_tokens")
}

func TestWebPushTokenLongerThan255CharactersIsStoredWhole(t *testing.T) {
	client := tests.New(t)

	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	endpoint := "https://push.example.com/" + strings.Repeat("a", 300)
	token := webSubscription(t, endpoint)

	client.PostJSON("/api/v1/me/push-tokens", map[string]any{
		"token":    token,
		"platform": "web",
	}).AssertCreated().
		AssertJSONPath("data.token", token).
		AssertJSONPath("data.platform", "web")

	client.AssertDatabaseHas("push_tokens", map[string]any{"token": token})

	// The widened limit also applies to unregistration, so a browser can drop a
	// subscription the push service no longer accepts.
	client.DeleteJSON("/api/v1/me/push-tokens", map[string]any{"token": token}).AssertNoContent()
	client.AssertDatabaseEmpty("push_tokens")
}
