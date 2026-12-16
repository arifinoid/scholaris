package feature_test

import (
	"testing"

	"go.laravel.com/db"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestMeExposesTheDefaultReminderPreferences(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	client.GetJSON("/api/v1/me").
		AssertOK().
		AssertJSONPath("data.reminders_enabled", true).
		AssertJSONPath("data.reminder_offsets", []any{720, 168, 24, 0})
}

func TestUsersCanChangeTheirReminderPreferences(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	client.PatchJSON("/api/v1/me", map[string]any{
		"locale":            "en",
		"reminders_enabled": false,
		"reminder_offsets":  []any{24, 0, 24},
	}).AssertOK().
		AssertJSONPath("data.locale", "en").
		AssertJSONPath("data.reminders_enabled", false).
		AssertJSONPath("data.reminder_offsets", []any{24, 0})

	client.GetJSON("/api/v1/me").
		AssertOK().
		AssertJSONPath("data.locale", "en").
		AssertJSONPath("data.reminders_enabled", false).
		AssertJSONPath("data.reminder_offsets", []any{24, 0})
}

func TestChangingOnlyTheLocaleKeepsTheReminderPreferences(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User, func(u *models.User) {
		u.ReminderOffsets = db.NewJSON([]int{48, 24})
	})
	client = client.WithToken(loginToken(t, client, user.Email))

	client.PatchJSON("/api/v1/me", map[string]any{"locale": "en"}).
		AssertOK().
		AssertJSONPath("data.locale", "en").
		AssertJSONPath("data.reminders_enabled", true).
		AssertJSONPath("data.reminder_offsets", []any{48, 24})
}

func TestReminderPreferenceValidationRejectsBadPayloads(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	client.PatchJSON("/api/v1/me", map[string]any{"reminder_offsets": []any{}}).
		AssertUnprocessable().
		AssertInvalid("reminder_offsets")

	client.PatchJSON("/api/v1/me", map[string]any{"reminder_offsets": []any{0, 8761}}).
		AssertUnprocessable().
		AssertInvalid("reminder_offsets.1")

	nine := make([]any, 9)
	for i := range nine {
		nine[i] = i
	}
	client.PatchJSON("/api/v1/me", map[string]any{"reminder_offsets": nine}).
		AssertUnprocessable().
		AssertInvalid("reminder_offsets")

	client.PatchJSON("/api/v1/me", map[string]any{"locale": "fr"}).
		AssertUnprocessable().
		AssertInvalid("locale")

	client.PatchJSON("/api/v1/me", map[string]any{"reminders_enabled": false}).
		AssertOK().
		AssertJSONPath("data.reminders_enabled", false)

	client.AssertDatabaseCount("users", 1)
}
