package feature_test

import (
	"fmt"
	"testing"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestNotificationRoutesRequireAToken(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/me/notifications").AssertUnauthorized()
	client.PostJSON("/api/v1/me/notifications/1/read", map[string]any{}).AssertUnauthorized()
}

func TestUsersCanListTheirNotificationsNewestFirstAndFilterByReadState(t *testing.T) {
	client := tests.New(t)
	client.Freeze()

	user := client.Create(factories.User)
	other := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	read := createNotification(t, client, &user, true)
	client.Travel(time.Minute)
	unread := createNotification(t, client, &user, false)
	client.Travel(time.Minute)
	createNotification(t, client, &other, false)

	client.GetJSON("/api/v1/me/notifications").
		AssertOK().
		AssertJSONCount("data", 2).
		AssertJSONPath("data.0.id", unread.ID).
		AssertJSONPath("data.1.id", read.ID).
		AssertJSONPath("data.0.read_at", nil).
		AssertJSONPathWhere("data.1.read_at", func(value string) bool { return value != "" }).
		AssertJSONPath("meta.total", 2).
		AssertJSONPath("meta.unread_count", 1)

	client.GetJSON("/api/v1/me/notifications?read=false").
		AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.id", unread.ID).
		AssertJSONPath("meta.unread_count", 1)

	client.GetJSON("/api/v1/me/notifications?read=true").
		AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.id", read.ID)

	client.GetJSON("/api/v1/me/notifications?read=maybe").
		AssertOK().
		AssertJSONCount("data", 2)
}

func TestUsersCanMarkTheirOwnNotificationsAsRead(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	unread := createNotification(t, client, &user, false)
	other := client.Create(factories.User)
	foreign := createNotification(t, client, &other, false)

	path := fmt.Sprintf("/api/v1/me/notifications/%d/read", unread.ID)
	client.PostJSON(path, map[string]any{}).
		AssertOK().
		AssertJSONPath("data.id", unread.ID).
		AssertJSONPathWhere("data.read_at", func(value string) bool { return value != "" })

	client.GetJSON("/api/v1/me/notifications").
		AssertOK().
		AssertJSONPath("meta.unread_count", 0)

	client.PostJSON(path, map[string]any{}).
		AssertOK().
		AssertJSONPath("data.id", unread.ID)

	client.PostJSON(fmt.Sprintf("/api/v1/me/notifications/%d/read", foreign.ID), map[string]any{}).
		AssertNotFound()

	client.AssertDatabaseCount("notifications", 2)
}

func TestNotificationPaginationClampsThePageSize(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	for range 3 {
		createNotification(t, client, &user, false)
	}

	client.GetJSON("/api/v1/me/notifications?per_page=1000").
		AssertOK().
		AssertJSONCount("data", 3).
		AssertJSONPath("meta.per_page", 100).
		AssertJSONPath("meta.total", 3)

	client.GetJSON("/api/v1/me/notifications?per_page=2").
		AssertOK().
		AssertJSONCount("data", 2).
		AssertJSONPath("meta.per_page", 2).
		AssertJSONPath("meta.last_page", 2)
}

func createNotification(t *testing.T, client *laraveltest.Client, user *models.User, read bool) models.Notification {
	t.Helper()

	notification := models.Notification{
		UserID: user.ID,
		Kind:   string(models.NotificationDeadline),
		Title:  "Deadline in 7 days",
		Body:   "Stipendium Hungaricum closes soon.",
	}
	if read {
		readAt := date.Now(client.Context()).UTC()
		notification.ReadAt = &readAt
	}
	if err := model.Create(client.Context(), &notification); err != nil {
		t.Fatal(err)
	}

	return notification
}
