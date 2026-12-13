package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheDatabaseSeederIsIdempotent(t *testing.T) {
	client := tests.New(t)

	// Running the seeder twice must not fail on the unique email constraint.
	client.Seed("database")
	client.Seed("database")
}
