package push_test

import (
	"crypto/ecdh"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/SherClockHolmes/webpush-go"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/push"
	"app/tests"
)

func TestSendWebPushPostsVapidAuthorizationTTLAndAnEncryptedBody(t *testing.T) {
	client := tests.New(t, laraveltest.Env(vapidEnv(t)))

	transport := &fakeWebPushTransport{status: http.StatusCreated}
	push.WebPushHTTPClient = transport
	t.Cleanup(func() { push.WebPushHTTPClient = nil })

	subscription, _ := newWebPushSubscription(t, "https://push.example.com/sub/12345")
	if err := push.SendWebPush(client.Context(), subscription, "Deadline in 7 days", "Apply before the deadline", "/applications/1"); err != nil {
		t.Fatal(err)
	}

	if transport.req.Method != http.MethodPost {
		t.Fatalf("expected POST, got %s", transport.req.Method)
	}
	if transport.req.URL.String() != subscription.Endpoint {
		t.Fatalf("expected the subscription endpoint, got %s", transport.req.URL)
	}

	auth := transport.req.Header.Get("Authorization")
	if !strings.HasPrefix(auth, "vapid t=") {
		t.Fatalf("expected a vapid Authorization header, got %q", auth)
	}
	if !strings.Contains(auth, ", k=") {
		t.Fatalf("expected the VAPID public key in the Authorization header, got %q", auth)
	}

	if ttl := transport.req.Header.Get("TTL"); ttl != "300" {
		t.Fatalf("expected TTL 300, got %q", ttl)
	}
	if encoding := transport.req.Header.Get("Content-Encoding"); encoding != "aes128gcm" {
		t.Fatalf("expected aes128gcm content encoding, got %q", encoding)
	}
	if len(transport.body) == 0 {
		t.Fatal("expected a non-empty encrypted body")
	}
}

func TestSendWebPushDeletesTheStoredTokenWhenTheEndpointReportsItGone(t *testing.T) {
	for _, status := range []int{http.StatusNotFound, http.StatusGone} {
		t.Run(http.StatusText(status), func(t *testing.T) {
			client := tests.New(t, laraveltest.Env(vapidEnv(t)))

			transport := &fakeWebPushTransport{status: status}
			push.WebPushHTTPClient = transport
			t.Cleanup(func() { push.WebPushHTTPClient = nil })

			user := client.Create(factories.User)
			subscription, raw := newWebPushSubscription(t, "https://push.example.com/sub/gone")
			if err := model.Create(client.Context(), &models.PushToken{
				UserID:   user.ID,
				Token:    raw,
				Platform: models.PlatformWeb,
			}); err != nil {
				t.Fatal(err)
			}

			if err := push.SendWebPush(client.Context(), subscription, "title", "body", "/applications/1"); err != nil {
				t.Fatal(err)
			}

			client.AssertDatabaseMissing("push_tokens", map[string]any{"token": raw})
		})
	}
}

func TestSendWebPushKeepsTheTokenWhenThePushServiceAcceptsIt(t *testing.T) {
	client := tests.New(t, laraveltest.Env(vapidEnv(t)))

	transport := &fakeWebPushTransport{status: http.StatusCreated}
	push.WebPushHTTPClient = transport
	t.Cleanup(func() { push.WebPushHTTPClient = nil })

	user := client.Create(factories.User)
	subscription, raw := newWebPushSubscription(t, "https://push.example.com/sub/keep")
	if err := model.Create(client.Context(), &models.PushToken{
		UserID:   user.ID,
		Token:    raw,
		Platform: models.PlatformWeb,
	}); err != nil {
		t.Fatal(err)
	}

	if err := push.SendWebPush(client.Context(), subscription, "title", "body", "/applications/1"); err != nil {
		t.Fatal(err)
	}

	client.AssertDatabaseHas("push_tokens", map[string]any{"token": raw})
}

func TestSendWebPushReturnsAnErrorWhenThePushServiceFails(t *testing.T) {
	client := tests.New(t, laraveltest.Env(vapidEnv(t)))

	transport := &fakeWebPushTransport{status: http.StatusInternalServerError}
	push.WebPushHTTPClient = transport
	t.Cleanup(func() { push.WebPushHTTPClient = nil })

	subscription, _ := newWebPushSubscription(t, "https://push.example.com/sub/failing")
	if err := push.SendWebPush(client.Context(), subscription, "title", "body", "/applications/1"); err == nil {
		t.Fatal("expected an error for a 500 response")
	}
}

// fakeWebPushTransport captures the request webpush-go built and answers with a
// scripted status, so the send path is exercised without a network.
type fakeWebPushTransport struct {
	status int
	req    *http.Request
	body   []byte
}

func (f *fakeWebPushTransport) Do(req *http.Request) (*http.Response, error) {
	body, _ := io.ReadAll(req.Body)
	f.req = req
	f.body = body

	return &http.Response{
		StatusCode: f.status,
		Status:     fmt.Sprintf("%d %s", f.status, http.StatusText(f.status)),
		Header:     make(http.Header),
		Body:       io.NopCloser(strings.NewReader("")),
		Request:    req,
	}, nil
}

// newWebPushSubscription builds a subscription with a real P-256 key, which
// webpush-go needs to encrypt a notification, plus its stored JSON form.
func newWebPushSubscription(t *testing.T, endpoint string) (webpush.Subscription, string) {
	t.Helper()

	key, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}

	auth := make([]byte, 16)
	if _, err := rand.Read(auth); err != nil {
		t.Fatal(err)
	}

	subscription := webpush.Subscription{
		Endpoint: endpoint,
		Keys: webpush.Keys{
			P256dh: base64.RawURLEncoding.EncodeToString(key.PublicKey().Bytes()),
			Auth:   base64.RawURLEncoding.EncodeToString(auth),
		},
	}

	raw, err := json.Marshal(subscription)
	if err != nil {
		t.Fatal(err)
	}

	return subscription, string(raw)
}

func vapidEnv(t *testing.T) map[string]string {
	t.Helper()

	privateKey, publicKey, err := webpush.GenerateVAPIDKeys()
	if err != nil {
		t.Fatal(err)
	}

	return map[string]string{
		"VAPID_PUBLIC_KEY":  publicKey,
		"VAPID_PRIVATE_KEY": privateKey,
		"VAPID_SUBJECT":     "mailto:push@example.com",
	}
}
