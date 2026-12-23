package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheScholarshipDetailReturnsItsRelations(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships", "scholarshipdetails")

	client.GetJSON("/api/v1/scholarships/stipendium-hungaricum").
		AssertOK().
		AssertExactJSONStructure(map[string]any{
			"data": map[string]any{
				"id":                  nil,
				"slug":                nil,
				"name":                nil,
				"provider":            nil,
				"country":             nil,
				"level":               nil,
				"funding":             nil,
				"status":              nil,
				"deadline_at":         nil,
				"announced_at":        nil,
				"duration":            nil,
				"language":            nil,
				"eligibility_summary": nil,
				"benefits":            nil,
				"url":                 nil,
				"stale_flag":          nil,
				"verified_at":         nil,
				"created_at":          nil,
				"updated_at":          nil,
				"source":              []any{"id", "name", "url", "country", "health_status", "last_scraped_at"},
				"source_id":           nil,
				"documents":           map[string]any{"*": []any{"id", "scholarship_id", "name", "is_required", "description", "sort_order"}},
				"steps":               map[string]any{"*": []any{"id", "scholarship_id", "order", "title", "description", "offset_days"}},
				"timeline":            map[string]any{"*": []any{"id", "scholarship_id", "event_date", "label", "description"}},
			},
		}).
		AssertJSONPath("data.slug", "stipendium-hungaricum").
		AssertJSONPath("data.deadline_at", "2027-02-01T00:00:00Z").
		AssertJSONPath("data.source.name", "Hungarian Government").
		AssertJSONPath("data.source.health_status", "unknown").
		AssertJSONCount("data.documents", 8).
		AssertJSONPath("data.documents.0.sort_order", 1).
		AssertJSONPath("data.documents.0.name", "Passport copy or national ID").
		AssertJSONCount("data.steps", 9).
		AssertJSONPath("data.steps.0.order", 1).
		AssertJSONCount("data.timeline", 2).
		AssertJSONPath("data.timeline.0.label", "Application deadline").
		AssertJSONPath("data.timeline.0.event_date", "2027-02-01T00:00:00Z").
		AssertJSONPath("data.timeline.1.event_date", nil)
}

func TestTheScholarshipDetailOrdersItsRelations(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships", "scholarshipdetails")

	client.GetJSON("/api/v1/scholarships/australia-awards").
		AssertOK().
		AssertJSONPath("data.documents.0.sort_order", 1).
		AssertJSONPath("data.documents.1.sort_order", 2).
		AssertJSONPath("data.steps.0.order", 1).
		AssertJSONPath("data.steps.1.order", 2).
		AssertJSONPath("data.timeline.0.event_date", "2027-02-01T00:00:00Z").
		AssertJSONPath("data.timeline.1.event_date", "2027-04-28T00:00:00Z")
}

func TestTheScholarshipDetailReturns404ForAnUnknownSlug(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/scholarships/does-not-exist").AssertNotFound()
}

func TestMetaFiltersReturnsDistinctValues(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships", "scholarshipdetails")

	client.GetJSON("/api/v1/meta/filters").
		AssertOK().
		AssertJSONStructure(map[string]any{
			"data": []any{"countries", "levels", "providers"},
		}).
		AssertJSONPath("data.levels", []any{"s1", "s2", "s3"}).
		AssertJSONCount("data.countries", 31).
		AssertJSONCount("data.providers", 32)
}

func TestTheScholarshipDetailsSeederIsIdempotent(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships", "scholarshipdetails")

	client.AssertDatabaseCount("document_requirements", 28)
	client.AssertDatabaseCount("application_steps", 23)
	client.AssertDatabaseCount("timeline_events", 8)

	client.Seed("scholarships", "scholarshipdetails")

	client.AssertDatabaseCount("document_requirements", 28)
	client.AssertDatabaseCount("application_steps", 23)
	client.AssertDatabaseCount("timeline_events", 8)
}
