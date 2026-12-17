package feature_test

import (
	"fmt"
	"testing"

	"go.laravel.com/laraveltest"

	"app/database/factories"
	"app/models"
	"app/tests"
)

// firstSeededScholarship returns the first catalog row as the API renders it.
func firstSeededScholarship(t *testing.T, client *laraveltest.Client) map[string]any {
	t.Helper()

	items := client.GetJSON("/api/v1/scholarships").AssertOK().JSON[map[string]any]()["data"].([]any)
	if len(items) == 0 {
		t.Fatal("expected the seeded catalog to be listed")
	}

	return items[0].(map[string]any)
}

// fileCorrectionReport submits a report as a reader so the fixture has the same
// shape as a real correction. It returns the created row and its author.
func fileCorrectionReport(
	t *testing.T,
	client *laraveltest.Client,
	scholarshipID int64,
) (map[string]any, models.User) {
	t.Helper()

	reporter := client.Create(factories.User)
	authed := client.WithToken(loginToken(t, client, reporter.Email))

	created := authed.PostJSON(
		fmt.Sprintf("/api/v1/scholarships/%d/report", scholarshipID),
		map[string]any{
			"field":   "deadline_at",
			"message": "The deadline shown is one year out of date.",
		},
	).AssertCreated()

	return created.JSON[map[string]any]()["data"].(map[string]any), reporter
}

func TestAdminReportShowReturnsTheReportWithItsRelations(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarship := firstSeededScholarship(t, client)
	scholarshipID := int64(scholarship["id"].(float64))

	report, reporter := fileCorrectionReport(t, client, scholarshipID)
	reportID := int64(report["id"].(float64))

	admin := client.Create(factories.User, func(user *models.User) { user.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	client.GetJSON(fmt.Sprintf("/api/v1/admin/reports/%d", reportID)).
		AssertOK().
		AssertJSONPath("data.id", reportID).
		AssertJSONPath("data.field", "deadline_at").
		AssertJSONPath("data.status", string(models.CorrectionPending)).
		AssertJSONPath("data.scholarship.id", scholarshipID).
		AssertJSONPath("data.scholarship.name", scholarship["name"]).
		AssertJSONPath("data.message", "The deadline shown is one year out of date.").
		AssertJSONPath("data.user.id", reporter.ID).
		AssertJSONPath("data.user.name", reporter.Name).
		// The moderation queue shows who reported a field, not their account.
		AssertJSONMissingPath("data.user.email")
}

func TestAdminReportUpdateRejectsAnAlreadyReviewedReport(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)

	report, _ := fileCorrectionReport(t, client, scholarshipID)
	reportID := int64(report["id"].(float64))

	admin := client.Create(factories.User, func(user *models.User) { user.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	path := fmt.Sprintf("/api/v1/admin/reports/%d", reportID)
	client.PatchJSON(path, map[string]any{"status": "approved"}).AssertOK()

	// A second review must not silently rewrite the moderation audit trail.
	client.PatchJSON(path, map[string]any{"status": "rejected"}).
		AssertUnprocessable().
		AssertInvalid("status")

	client.GetJSON(path).
		AssertOK().
		AssertJSONPath("data.status", string(models.CorrectionApproved)).
		AssertJSONPath("data.reviewed_by", admin.ID)
}

func TestAdminReportShowRequiresAnAdminToken(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)

	report, _ := fileCorrectionReport(t, client, scholarshipID)
	path := fmt.Sprintf("/api/v1/admin/reports/%d", int64(report["id"].(float64)))

	client.GetJSON(path).AssertUnauthorized()

	user := client.Create(factories.User)
	client.WithToken(loginToken(t, client, user.Email)).GetJSON(path).AssertForbidden()
}

func TestAdminReportShowUnknownIDIsNotFound(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")

	admin := client.Create(factories.User, func(user *models.User) { user.Role = models.RoleAdmin })
	client = client.WithToken(loginToken(t, client, admin.Email))

	client.GetJSON("/api/v1/admin/reports/999999").AssertNotFound()
}
