package feature_test

import (
	"fmt"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestScholarshipReportRequiresAToken(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)

	client.PostJSON(fmt.Sprintf("/api/v1/scholarships/%d/report", scholarshipID), map[string]any{
		"field":   "name",
		"message": "The scholarship name is misspelled.",
	}).AssertUnauthorized()
}

func TestUsersCanReportAScholarshipField(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)

	admin := client.Create(factories.User, func(user *models.User) { user.Role = models.RoleAdmin })
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	created := client.PostJSON(fmt.Sprintf("/api/v1/scholarships/%d/report", scholarshipID), map[string]any{
		"field":   "deadline_at",
		"message": "The deadline shown is one year out of date.",
	}).AssertCreated()

	data := created.JSON[map[string]any]()["data"].(map[string]any)
	if data["field"] != "deadline_at" {
		t.Fatalf("expected field deadline_at, got %v", data["field"])
	}
	if data["status"] != string(models.CorrectionPending) {
		t.Fatalf("expected status pending, got %v", data["status"])
	}
	if data["user_id"] != float64(user.ID) {
		t.Fatalf("expected user_id %d, got %v", user.ID, data["user_id"])
	}
	if data["scholarship_id"] != float64(scholarshipID) {
		t.Fatalf("expected scholarship_id %d, got %v", scholarshipID, data["scholarship_id"])
	}
	if data["reviewed_by"] != nil {
		t.Fatalf("expected reviewed_by to be null, got %v", data["reviewed_by"])
	}

	count, err := model.Query[models.Notification]().
		WhereEq("user_id", admin.ID).
		WhereEq("kind", string(models.NotificationReport)).
		Count(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if count != 1 {
		t.Fatalf("expected one admin notification, got %d", count)
	}
}

func TestReportValidationRejectsAnUnknownFieldAndShortMessage(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	path := fmt.Sprintf("/api/v1/scholarships/%d/report", scholarshipID)

	client.PostJSON(path, map[string]any{
		"field":   "bogus",
		"message": "A long enough message.",
	}).AssertUnprocessable().AssertInvalid("field")

	client.PostJSON(path, map[string]any{
		"field":   "name",
		"message": "too short",
	}).AssertUnprocessable().AssertInvalid("message")
}

func TestReportingAnUnknownScholarshipReturnsNotFound(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	client.PostJSON("/api/v1/scholarships/999999/report", map[string]any{
		"field":   "name",
		"message": "This scholarship does not exist.",
	}).AssertNotFound()
}

func TestADuplicatePendingReportIsRejected(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	path := fmt.Sprintf("/api/v1/scholarships/%d/report", scholarshipID)
	body := map[string]any{"field": "provider", "message": "The provider name is wrong."}

	client.PostJSON(path, body).AssertCreated()
	client.PostJSON(path, body).AssertConflict()

	count, err := model.Query[models.CorrectionReport]().Count(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if count != 1 {
		t.Fatalf("expected one report, got %d", count)
	}
}

// The pending check is a database constraint, so a duplicate is rejected even
// when two requests pass the handler's pre-check at the same time.
func TestOnlyOnePendingReportPerUserScholarshipAndFieldCanBeStored(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)
	reporter := client.Create(factories.User)

	createCorrectionReport(t, client, reporter, scholarshipID, "name", "The name is misspelled.")

	duplicate := models.CorrectionReport{
		UserID:        reporter.ID,
		ScholarshipID: scholarshipID,
		Field:         "name",
		Message:       "The same problem, reported twice.",
		Status:        models.CorrectionPending,
	}
	if err := model.Create(client.Context(), &duplicate); !db.IsUniqueViolation(err) {
		t.Fatalf("duplicate pending report: err = %v, want a unique violation", err)
	}

	other := duplicate
	other.Field = "provider"
	if err := model.Create(client.Context(), &other); err != nil {
		t.Fatalf("a different field must still be reportable: %v", err)
	}
}

// The moderation queue shows who reported a field, not their account. The
// reporter's email, locale and Google id must never reach an admin client.
func TestAdminReportPayloadsDoNotExposeTheReportersAccount(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)
	reporter := client.Create(factories.User, func(user *models.User) {
		user.Name = "Rina"
		user.Email = "rina@example.com"
	})
	admin := client.Create(factories.User, func(user *models.User) { user.Role = models.RoleAdmin })
	report := createCorrectionReport(t, client, reporter, scholarshipID, "name", "The name is misspelled.")

	client = client.WithToken(loginToken(t, client, admin.Email))

	client.GetJSON("/api/v1/admin/reports").
		AssertOK().
		AssertJSONPath("data.0.user.name", "Rina").
		AssertJSONMissingPath("data.0.user.email")

	client.GetJSON(fmt.Sprintf("/api/v1/admin/reports/%d", report.ID)).
		AssertOK().
		AssertJSONPath("data.user.name", "Rina").
		AssertJSONMissingPath("data.user.email")
}

func TestAdminReportRoutesRequireAnAdminToken(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/admin/reports").AssertUnauthorized()
	client.PatchJSON("/api/v1/admin/reports/1", map[string]any{"status": "approved"}).AssertUnauthorized()

	user := client.Create(factories.User)
	userClient := client.WithToken(loginToken(t, client, user.Email))
	userClient.GetJSON("/api/v1/admin/reports").AssertForbidden()
	userClient.PatchJSON("/api/v1/admin/reports/1", map[string]any{"status": "approved"}).AssertForbidden()
}

func TestAdminCanListReportsFilteredByStatusAndScholarship(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)
	reporter := client.Create(factories.User)
	admin := client.Create(factories.User, func(user *models.User) { user.Role = models.RoleAdmin })

	pending := createCorrectionReport(t, client, reporter, scholarshipID, "name", "The name is misspelled.")
	approved := createCorrectionReport(t, client, reporter, scholarshipID, "provider", "The provider is wrong.")
	if err := model.Update(client.Context(), &approved, db.Values{
		"status":      models.CorrectionApproved,
		"reviewed_by": admin.ID,
	}); err != nil {
		t.Fatal(err)
	}

	client = client.WithToken(loginToken(t, client, admin.Email))

	client.GetJSON("/api/v1/admin/reports").
		AssertOK().
		AssertJSONCount("data", 2).
		AssertJSONPath("data.0.id", approved.ID)

	client.GetJSON("/api/v1/admin/reports?status=pending").
		AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.id", pending.ID)

	client.GetJSON("/api/v1/admin/reports?status=approved").
		AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.id", approved.ID)

	client.GetJSON(fmt.Sprintf("/api/v1/admin/reports?scholarship_id=%d", scholarshipID)).
		AssertOK().
		AssertJSONCount("data", 2)

	client.GetJSON("/api/v1/admin/reports?scholarship_id=999999").
		AssertOK().
		AssertJSONCount("data", 0)
}

func TestAdminCanApproveAReportAndRejectAnInvalidStatus(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)
	reporter := client.Create(factories.User)
	admin := client.Create(factories.User, func(user *models.User) { user.Role = models.RoleAdmin })
	report := createCorrectionReport(t, client, reporter, scholarshipID, "url", "The link is broken.")

	client = client.WithToken(loginToken(t, client, admin.Email))
	path := fmt.Sprintf("/api/v1/admin/reports/%d", report.ID)

	client.PatchJSON(path, map[string]any{"status": "approved"}).
		AssertOK().
		AssertJSONPath("data.status", "approved").
		AssertJSONPath("data.reviewed_by", admin.ID)

	client.PatchJSON(path, map[string]any{"status": "pending"}).
		AssertUnprocessable().
		AssertInvalid("status")

	client.PatchJSON("/api/v1/admin/reports/999999", map[string]any{"status": "approved"}).
		AssertNotFound()
}

func createCorrectionReport(t *testing.T, client *laraveltest.Client, user models.User, scholarshipID int64, field, message string) models.CorrectionReport {
	t.Helper()

	report := models.CorrectionReport{
		UserID:        user.ID,
		ScholarshipID: scholarshipID,
		Field:         field,
		Message:       message,
		Status:        models.CorrectionPending,
	}
	if err := model.Create(client.Context(), &report); err != nil {
		t.Fatal(err)
	}

	return report
}
