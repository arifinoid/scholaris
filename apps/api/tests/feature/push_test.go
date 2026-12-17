package feature_test

import (
	"crypto/ecdh"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/SherClockHolmes/webpush-go"
	"go.laravel.com/db"
	"go.laravel.com/httpclienttest"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/database/factories"
	"app/jobs"
	"app/models"
	"app/tests"
)

const expoPushURL = "https://exp.host/--/api/v2/push/send"

func TestSendReminderDeliversPushAndMarksTheRowSent(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	expo := httpclienttest.New(client).
		Respond("exp.host/*", httpclienttest.JSON(map[string]any{
			"data": []map[string]any{{"status": "ok", "id": "ticket-1"}},
		}))

	now := client.Now()
	user := client.Create(factories.User)
	createPushToken(t, client, user.ID, "expo-token-12345", models.PlatformIOS)
	scholarship := createScholarship(t, client, "push-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)
	reminder := createReminder(t, client, application.ID, now, models.ChannelPush)

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertSucceeded()

	updated, err := model.Find[models.Reminder](client.Context(), reminder.ID)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Status != models.ReminderSent {
		t.Fatalf("expected status sent, got %q", updated.Status)
	}
	if updated.Attempts != 1 {
		t.Fatalf("expected 1 attempt, got %d", updated.Attempts)
	}

	tokens, err := model.Query[models.PushToken]().WhereEq("user_id", user.ID).Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(tokens) != 1 {
		t.Fatalf("expected the accepted token to stay stored, got %d tokens", len(tokens))
	}

	expo.AssertSent(func(req *httpclienttest.Request) bool {
		if req.Method != http.MethodPost || req.URL != expoPushURL {
			return false
		}

		body := req.Data()
		if body["title"] != "Deadline in 7 days" {
			return false
		}
		if !strings.Contains(fmt.Sprint(body["body"]), scholarship.Name) {
			return false
		}

		data, ok := body["data"].(map[string]any)
		if !ok {
			return false
		}

		return data["url"] == fmt.Sprintf("/applications/%d", application.ID)
	})
}

func TestSendReminderDeletesTheTokenWhenExpoReportsDeviceNotRegistered(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	httpclienttest.New(client).
		Respond("exp.host/*", httpclienttest.JSON(map[string]any{
			"data": []map[string]any{{
				"status":  "error",
				"message": "DeviceNotRegistered",
				"details": map[string]any{"error": "DeviceNotRegistered"},
			}},
		}))

	now := client.Now()
	user := client.Create(factories.User)
	createPushToken(t, client, user.ID, "expo-token-12345", models.PlatformIOS)
	scholarship := createScholarship(t, client, "push-rejected-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)
	reminder := createReminder(t, client, application.ID, now, models.ChannelPush)

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertSucceeded()

	updated, err := model.Find[models.Reminder](client.Context(), reminder.ID)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Status != models.ReminderSent {
		t.Fatalf("expected the reminder to be sent, got %q", updated.Status)
	}

	client.AssertDatabaseEmpty("push_tokens")
}

func TestSendReminderKeepsHealthyTokensWhenOneTicketFails(t *testing.T) {
	client := tests.New(t)
	client.FreezeSecond()

	httpclienttest.New(client).
		Respond("exp.host/*", httpclienttest.AnswerFunc(func(req *httpclienttest.Request) httpclienttest.Answer {
			data := make([]map[string]any, 0)
			for _, token := range requestTokens(req) {
				if strings.Contains(token, "bad") {
					data = append(data, map[string]any{
						"status":  "error",
						"message": "DeviceNotRegistered",
						"details": map[string]any{"error": "DeviceNotRegistered"},
					})
					continue
				}

				data = append(data, map[string]any{"status": "ok"})
			}

			return httpclienttest.JSON(map[string]any{"data": data})
		}))

	now := client.Now()
	user := client.Create(factories.User)
	createPushToken(t, client, user.ID, "expo-token-good", models.PlatformIOS)
	createPushToken(t, client, user.ID, "expo-token-bad", models.PlatformAndroid)
	scholarship := createScholarship(t, client, "push-mixed-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)
	reminder := createReminder(t, client, application.ID, now, models.ChannelPush)

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertSucceeded()

	updated, err := model.Find[models.Reminder](client.Context(), reminder.ID)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Status != models.ReminderSent {
		t.Fatalf("expected the reminder to be sent, got %q", updated.Status)
	}

	tokens, err := model.Query[models.PushToken]().WhereEq("user_id", user.ID).Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(tokens) != 1 || tokens[0].Token != "expo-token-good" {
		t.Fatalf("expected only the healthy token to stay, got %+v", tokens)
	}
}

func TestSendReminderFallsBackToInAppNotificationWhenPushIsDisabled(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"EXPO_PUSH_ENABLED": "false"}))
	client.FreezeSecond()

	expo := httpclienttest.New(client)

	now := client.Now()
	user := client.Create(factories.User)
	scholarship := createScholarship(t, client, "push-disabled-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)
	reminder := createReminder(t, client, application.ID, now, models.ChannelPush)

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertSucceeded()

	updated, err := model.Find[models.Reminder](client.Context(), reminder.ID)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Status != models.ReminderSent {
		t.Fatalf("expected status sent, got %q", updated.Status)
	}

	notifications, err := model.Query[models.Notification]().
		WhereEq("user_id", user.ID).
		Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(notifications) != 1 {
		t.Fatalf("expected one fallback notification, got %d", len(notifications))
	}
	if notifications[0].Kind != string(models.NotificationDeadline) {
		t.Fatalf("expected kind deadline, got %q", notifications[0].Kind)
	}

	expo.AssertNothingSent()
}

func createPushToken(t *testing.T, client *laraveltest.Client, userID int64, token string, platform models.PushPlatform) {
	t.Helper()

	if err := model.Create(client.Context(), &models.PushToken{
		UserID:   userID,
		Token:    token,
		Platform: platform,
	}); err != nil {
		t.Fatal(err)
	}
}

func requestTokens(req *httpclienttest.Request) []string {
	switch to := req.Data()["to"].(type) {
	case []string:
		return to
	case []any:
		tokens := make([]string, 0, len(to))
		for _, item := range to {
			tokens = append(tokens, fmt.Sprint(item))
		}

		return tokens
	default:
		return nil
	}
}

// TestSendReminderRoutesWebSubscriptionsToWebPushAndKeepsThem is the regression
// guard for the deletion bug: push.Send used to send every stored token to Expo,
// and sendBatch deletes the tokens Expo rejects. A web subscription sent to Expo
// is always rejected, so the first reminder would silently destroy it. One user
// with an ios token and a web token must reach both transports, and the web row
// must survive.
func TestSendReminderRoutesWebSubscriptionsToWebPushAndKeepsThem(t *testing.T) {
	privateKey, publicKey, err := webpush.GenerateVAPIDKeys()
	if err != nil {
		t.Fatal(err)
	}

	var webHits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		webHits.Add(1)
		w.WriteHeader(http.StatusCreated)
	}))
	defer server.Close()

	client := tests.New(t, laraveltest.Env(map[string]string{
		"VAPID_PUBLIC_KEY":  publicKey,
		"VAPID_PRIVATE_KEY": privateKey,
		"VAPID_SUBJECT":     "mailto:push@example.com",
	}))
	client.FreezeSecond()

	user := client.Create(factories.User)
	createPushToken(t, client, user.ID, "expo-token-12345", models.PlatformIOS)
	createPushToken(t, client, user.ID, webSubscription(t, server.URL), models.PlatformWeb)

	expo := httpclienttest.New(client).
		Respond("exp.host/*", httpclienttest.AnswerFunc(func(req *httpclienttest.Request) httpclienttest.Answer {
			data := make([]map[string]any, 0)
			for _, token := range requestTokens(req) {
				// Expo cannot deliver a web subscription, so it rejects it. The
				// old code deleted the token on rejection.
				if strings.Contains(token, "127.0.0.1") {
					data = append(data, map[string]any{
						"status":  "error",
						"message": "DeviceNotRegistered",
						"details": map[string]any{"error": "DeviceNotRegistered"},
					})
					continue
				}

				data = append(data, map[string]any{"status": "ok"})
			}

			return httpclienttest.JSON(map[string]any{"data": data})
		}))

	now := client.Now()
	scholarship := createScholarship(t, client, "web-routing-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)
	reminder := createReminder(t, client, application.ID, now, models.ChannelPush)

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertSucceeded()

	expo.AssertSent(func(req *httpclienttest.Request) bool {
		if req.Method != http.MethodPost || req.URL != expoPushURL {
			return false
		}

		tokens := requestTokens(req)

		return len(tokens) == 1 && tokens[0] == "expo-token-12345"
	})

	if hits := webHits.Load(); hits != 1 {
		t.Fatalf("expected exactly one request to the web push endpoint, got %d", hits)
	}

	tokens, err := model.Query[models.PushToken]().WhereEq("user_id", user.ID).Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(tokens) != 2 {
		t.Fatalf("expected both the ios and the web token to stay stored, got %d tokens", len(tokens))
	}
}

// TestSendReminderDeliversWebPushWhenExpoIsDisabled pins the fallback change: a
// user whose only token is a browser subscription must still be reached when
// Expo is off, so the in-app fallback keys off "no push channel", not off Expo.
func TestSendReminderDeliversWebPushWhenExpoIsDisabled(t *testing.T) {
	privateKey, publicKey, err := webpush.GenerateVAPIDKeys()
	if err != nil {
		t.Fatal(err)
	}

	var webHits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		webHits.Add(1)
		w.WriteHeader(http.StatusCreated)
	}))
	defer server.Close()

	client := tests.New(t, laraveltest.Env(map[string]string{
		"EXPO_PUSH_ENABLED": "false",
		"VAPID_PUBLIC_KEY":  publicKey,
		"VAPID_PRIVATE_KEY": privateKey,
		"VAPID_SUBJECT":     "mailto:push@example.com",
	}))
	client.FreezeSecond()

	expo := httpclienttest.New(client)

	user := client.Create(factories.User)
	createPushToken(t, client, user.ID, webSubscription(t, server.URL), models.PlatformWeb)

	now := client.Now()
	scholarship := createScholarship(t, client, "web-only-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)
	reminder := createReminder(t, client, application.ID, now, models.ChannelPush)

	client.Attempt(jobs.SendReminder{ReminderID: reminder.ID}).AssertSucceeded()

	updated, err := model.Find[models.Reminder](client.Context(), reminder.ID)
	if err != nil {
		t.Fatal(err)
	}
	if updated.Status != models.ReminderSent {
		t.Fatalf("expected status sent, got %q", updated.Status)
	}

	if hits := webHits.Load(); hits != 1 {
		t.Fatalf("expected exactly one web push request, got %d", hits)
	}

	expo.AssertNothingSent()
}

// TestGenerateRemindersAddsPushForAWebOnlyUserWhenExpoIsDisabled pins that
// generation treats web push as a channel, so a web-only user still gets push
// reminders when Expo is off.
func TestGenerateRemindersAddsPushForAWebOnlyUserWhenExpoIsDisabled(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"EXPO_PUSH_ENABLED": "false",
		"VAPID_PUBLIC_KEY":  "BC9c-public-key",
		"VAPID_PRIVATE_KEY": "private-key",
	}))
	client.FreezeSecond()

	now := client.Now()
	user := client.Create(factories.User, func(u *models.User) {
		u.RemindersEnabled = true
		u.ReminderOffsets = db.NewJSON([]int{48, 24})
	})
	createPushToken(t, client, user.ID, webSubscription(t, "https://push.example.com/sub/web-only"), models.PlatformWeb)

	scholarship := createScholarship(t, client, "web-only-gen-scheme", now.Add(7*24*time.Hour))
	application := createApplication(t, client, &user, &scholarship)

	client.Attempt(jobs.GenerateReminders{}).AssertSucceeded()

	if count := reminderCount(t, client, application.ID, "channel", string(models.ChannelPush)); count != 2 {
		t.Fatalf("expected 2 push reminders for a web-only user while web push is enabled, got %d", count)
	}
}

// webSubscription builds a stored web push token: the subscription JSON a browser
// PushSubscription.toJSON() produces, carrying a real P-256 key so webpush-go can
// encrypt a notification to it.
func webSubscription(t *testing.T, endpoint string) string {
	t.Helper()

	key, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}

	auth := make([]byte, 16)
	if _, err := rand.Read(auth); err != nil {
		t.Fatal(err)
	}

	raw, err := json.Marshal(webpush.Subscription{
		Endpoint: endpoint,
		Keys: webpush.Keys{
			P256dh: base64.RawURLEncoding.EncodeToString(key.PublicKey().Bytes()),
			Auth:   base64.RawURLEncoding.EncodeToString(auth),
		},
	})
	if err != nil {
		t.Fatal(err)
	}

	return string(raw)
}
