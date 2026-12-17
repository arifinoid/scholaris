package feature_test

import (
	"testing"

	"go.laravel.com/laraveltest"

	"app/tests"
)

func TestMetaPushPublishesTheConfiguredVapidPublicKey(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"VAPID_PUBLIC_KEY":  "BC9c-public-key",
		"VAPID_PRIVATE_KEY": "private-key",
		"VAPID_SUBJECT":     "mailto:push@example.com",
	}))

	client.GetJSON("/api/v1/meta/push").AssertOK().
		AssertJSONPath("data.enabled", true).
		AssertJSONPath("data.public_key", "BC9c-public-key")
}

func TestMetaPushReportsDisabledWhenTheVapidKeysAreMissing(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"VAPID_PUBLIC_KEY":  "",
		"VAPID_PRIVATE_KEY": "",
	}))

	client.GetJSON("/api/v1/meta/push").AssertOK().
		AssertJSONPath("data.enabled", false).
		AssertJSONPath("data.public_key", "")
}

func TestMetaPushReportsDisabledWhenTheChannelIsTurnedOff(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"WEB_PUSH_ENABLED":  "false",
		"VAPID_PUBLIC_KEY":  "BC9c-public-key",
		"VAPID_PRIVATE_KEY": "private-key",
	}))

	client.GetJSON("/api/v1/meta/push").AssertOK().
		AssertJSONPath("data.enabled", false).
		AssertJSONPath("data.public_key", "")
}
