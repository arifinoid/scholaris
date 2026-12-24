package sources_test

import (
	"os"
	"testing"
	"time"

	"go.laravel.com/httpclienttest"

	"app/scraper/sources"
	"app/tests"
)

// fixture reads a saved real-HTML page for an adapter.
func fixture(t *testing.T, key string) []byte {
	t.Helper()

	raw, err := os.ReadFile("testdata/" + key + ".html")
	if err != nil {
		t.Fatalf("read fixture for %s: %v", key, err)
	}

	return raw
}

// parseFixture parses a saved page with an adapter, without the network.
func parseFixture(t *testing.T, adapter sources.Adapter) []sources.Item {
	t.Helper()

	items, err := adapter.(sources.Parser).Parse(fixture(t, adapter.Key()))
	if err != nil {
		t.Fatalf("parse %s fixture: %v", adapter.Key(), err)
	}

	return items
}

// assertItems compares every field of every parsed item against the expectation.
func assertItems(t *testing.T, got, want []sources.Item) {
	t.Helper()

	if len(got) != len(want) {
		t.Fatalf("expected %d items, got %d", len(want), len(got))
	}

	for i := range want {
		assertItem(t, got[i], want[i])
	}
}

func assertItem(t *testing.T, got, want sources.Item) {
	t.Helper()

	if got.ExternalID != want.ExternalID {
		t.Errorf("ExternalID = %q, want %q", got.ExternalID, want.ExternalID)
	}
	if got.Name != want.Name {
		t.Errorf("Name = %q, want %q", got.Name, want.Name)
	}
	if got.Provider != want.Provider {
		t.Errorf("Provider = %q, want %q", got.Provider, want.Provider)
	}
	if got.Country != want.Country {
		t.Errorf("Country = %q, want %q", got.Country, want.Country)
	}
	if got.Level != want.Level {
		t.Errorf("Level = %q, want %q", got.Level, want.Level)
	}
	if got.Funding != want.Funding {
		t.Errorf("Funding = %q, want %q", got.Funding, want.Funding)
	}
	if got.Status != want.Status {
		t.Errorf("Status = %q, want %q", got.Status, want.Status)
	}
	if !timesEqual(got.DeadlineAt, want.DeadlineAt) {
		t.Errorf("DeadlineAt = %v, want %v", got.DeadlineAt, want.DeadlineAt)
	}
	if got.URL != want.URL {
		t.Errorf("URL = %q, want %q", got.URL, want.URL)
	}
	if !stringsEqual(got.Language, want.Language) {
		t.Errorf("Language = %v, want %v", got.Language, want.Language)
	}
	if !stringsEqual(got.Benefits, want.Benefits) {
		t.Errorf("Benefits = %v, want %v", got.Benefits, want.Benefits)
	}
}

func timesEqual(got, want *time.Time) bool {
	if got == nil || want == nil {
		return got == nil && want == nil
	}

	return got.Equal(*want)
}

func stringsEqual(got, want *string) bool {
	if got == nil || want == nil {
		return got == nil && want == nil
	}

	return *got == *want
}

// TestAdaptersFetchSendsProjectUserAgent stubs the HTTP layer and checks every
// adapter sends the project User-Agent and parses the fixture it is served.
func TestAdaptersFetchSendsProjectUserAgent(t *testing.T) {
	adapters := []sources.Adapter{
		sources.StipendiumHungaricum{},
		sources.AustraliaAwards{},
		sources.StudyInKorea{},
		sources.TurkiyeBurslari{},
		sources.SIScholarship{},
		sources.KAUST{},
		sources.ManaakiNewZealand{},
		sources.FulbrightIndonesia{},
		sources.EiffelExcellence{},
		sources.OeadErnstMach{},
	}

	for _, adapter := range adapters {
		t.Run(adapter.Key(), func(t *testing.T) {
			client := tests.New(t)
			fake := httpclienttest.New(client).
				Respond(adapter.BaseURL(), httpclienttest.Text(string(fixture(t, adapter.Key())))).
				PreventStrayRequests()

			items, err := adapter.Fetch(client.Context())
			if err != nil {
				t.Fatalf("fetch %s: %v", adapter.Key(), err)
			}
			if len(items) == 0 {
				t.Fatalf("expected %s to parse at least one item", adapter.Key())
			}

			fake.AssertSent(func(req *httpclienttest.Request) bool {
				return req.Method == "GET" && req.HasHeader("User-Agent", sources.UserAgent)
			})
		})
	}
}

// TestRequireItemsRejectsEmptyAndIncompletePages covers the shared sanity rule.
func TestRequireItemsRejectsEmptyAndIncompletePages(t *testing.T) {
	tests := []struct {
		name  string
		items []sources.Item
	}{
		{name: "no items", items: nil},
		{name: "missing name", items: []sources.Item{{Country: "Hungary"}}},
		{name: "missing country", items: []sources.Item{{Name: "Scheme"}}},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if err := sources.RequireItems(test.items); err == nil {
				t.Fatal("expected a sanity error")
			}
		})
	}

	if err := sources.RequireItems([]sources.Item{{Name: "Scheme", Country: "Hungary"}}); err != nil {
		t.Fatalf("expected a complete item to pass, got %v", err)
	}
}
