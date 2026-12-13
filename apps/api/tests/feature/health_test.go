package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheHealthEndpointReportsOK(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/health").
		AssertOK().
		AssertJSON(map[string]any{"status": "ok"})
}
