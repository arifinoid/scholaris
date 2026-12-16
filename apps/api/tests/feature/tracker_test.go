package feature_test

import (
	"fmt"
	"strings"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/webtest"

	"app/database/factories"
	"app/tests"
)

func TestMeRoutesRequireAToken(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/me").AssertUnauthorized()
	client.PatchJSON("/api/v1/me", map[string]any{"locale": "en"}).AssertUnauthorized()
	client.GetJSON("/api/v1/me/applications").AssertUnauthorized()
	client.PostJSON("/api/v1/me/applications", map[string]any{}).AssertUnauthorized()
	client.GetJSON("/api/v1/me/applications/1").AssertUnauthorized()
	client.PatchJSON("/api/v1/me/applications/1", map[string]any{}).AssertUnauthorized()
	client.DeleteJSON("/api/v1/me/applications/1", nil).AssertUnauthorized()
	client.GetJSON("/api/v1/me/applications/1/documents").AssertUnauthorized()
	client.GetJSON("/api/v1/me/documents/1").AssertUnauthorized()
	client.PatchJSON("/api/v1/me/documents/1", map[string]any{}).AssertUnauthorized()
	client.DeleteJSON("/api/v1/me/documents/1/upload", nil).AssertUnauthorized()
}

func TestUsersCanReadAndUpdateTheirProfile(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	client.GetJSON("/api/v1/me").
		AssertOK().
		AssertJSONPath("data.id", user.ID).
		AssertJSONPath("data.name", user.Name).
		AssertJSONPath("data.email", user.Email).
		AssertJSONPath("data.locale", "id").
		AssertJSONPath("data.role", "user")

	client.PatchJSON("/api/v1/me", map[string]any{"locale": "en"}).
		AssertOK().
		AssertJSONPath("data.locale", "en")

	client.PatchJSON("/api/v1/me", map[string]any{"locale": "fr"}).
		AssertUnprocessable().
		AssertInvalid("locale")
}

func TestCreatingAnApplicationSeedsItsDocumentChecklist(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	created := client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
	}).AssertCreated()

	data := created.JSON[map[string]any]()["data"].(map[string]any)

	if status := data["status"]; status != "researching" {
		t.Fatalf("expected the default status researching, got %v", status)
	}
	if slug := data["scholarship"].(map[string]any)["slug"]; slug != "stipendium-hungaricum" {
		t.Fatalf("expected the scholarship summary, got %v", slug)
	}
	if health := data["scholarship"].(map[string]any)["source"].(map[string]any)["health_status"]; health != "unknown" {
		t.Fatalf("expected the source health status, got %v", health)
	}

	created.AssertJSONPath("data.progress.total", 8)
	created.AssertJSONPath("data.progress.missing", 8)
	created.AssertJSONCount("data.documents", 8)
	created.AssertJSONPath("data.documents.0.name", "Passport copy or national ID")
	created.AssertJSONPath("data.documents.0.status", "missing")

	client.AssertDatabaseCount("user_applications", 1)
	client.AssertDatabaseCount("user_documents", 8)
}

func TestTrackingTheSameScholarshipTwiceConflicts(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	body := map[string]any{"scholarship_id": scholarshipID}
	client.PostJSON("/api/v1/me/applications", body).AssertCreated()

	client.PostJSON("/api/v1/me/applications", body).
		AssertConflict().
		AssertJSONPath("message", "You are already tracking this scholarship.")

	client.AssertDatabaseCount("user_applications", 1)
}

func TestApplicationValidationRejectsInvalidPayloads(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships")
	scholarshipID := firstScholarshipID(t, client)
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	client.PostJSON("/api/v1/me/applications", map[string]any{}).
		AssertUnprocessable().
		AssertInvalid("scholarship_id")

	client.PostJSON("/api/v1/me/applications", map[string]any{"scholarship_id": 999999}).
		AssertUnprocessable().
		AssertInvalid("scholarship_id")

	client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
		"status":         "bogus",
	}).AssertUnprocessable().AssertInvalid("status")

	client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
		"notes":          strings.Repeat("a", 5001),
	}).AssertUnprocessable().AssertInvalid("notes")
}

func TestUsersCanListShowUpdateAndDeleteTheirApplications(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	created := client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
		"notes":          "waiting on diploma",
	}).AssertCreated()

	application := created.JSON[map[string]any]()["data"].(map[string]any)
	applicationID := int64(application["id"].(float64))
	path := fmt.Sprintf("/api/v1/me/applications/%d", applicationID)

	client.GetJSON("/api/v1/me/applications").
		AssertOK().
		AssertJSONPath("meta.total", 1).
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.id", applicationID).
		AssertJSONPath("data.0.status", "researching").
		AssertJSONPath("data.0.progress.total", 8).
		AssertJSONPath("data.0.progress.missing", 8).
		AssertJSONMissingPath("data.0.documents")

	client.GetJSON(path).
		AssertOK().
		AssertJSONPath("data.id", applicationID).
		AssertJSONPath("data.scholarship.slug", "stipendium-hungaricum").
		AssertJSONCount("data.documents", 8)

	client.PatchJSON(path, map[string]any{
		"status":       "documents",
		"current_step": 2,
		"applied_at":   "2026-12-01T00:00:00Z",
	}).AssertOK().
		AssertJSONPath("data.status", "documents").
		AssertJSONPath("data.current_step", 2).
		AssertJSONPath("data.applied_at", "2026-12-01T00:00:00Z").
		AssertJSONPath("data.notes", "waiting on diploma")

	client.PatchJSON(path, map[string]any{"status": "bogus"}).
		AssertUnprocessable().
		AssertInvalid("status")

	client.GetJSON(path+"/documents").
		AssertOK().
		AssertJSONCount("data", 8).
		AssertJSONPath("data.0.name", "Passport copy or national ID")

	client.DeleteJSON(path, nil).AssertNoContent()
	client.GetJSON(path).AssertNotFound()
	client.AssertDatabaseCount("user_documents", 0)
}

func TestUsersCannotSeeOrChangeAnotherUsersApplications(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")

	owner := client.Create(factories.User)
	ownerClient := client.WithToken(loginToken(t, client, owner.Email))

	created := ownerClient.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
	}).AssertCreated()
	application := created.JSON[map[string]any]()["data"].(map[string]any)
	applicationID := int64(application["id"].(float64))
	documentID := int64(application["documents"].([]any)[0].(map[string]any)["id"].(float64))

	other := client.Create(factories.User)
	otherClient := client.WithToken(loginToken(t, client, other.Email))

	otherClient.GetJSON("/api/v1/me/applications").
		AssertOK().
		AssertJSONPath("meta.total", 0).
		AssertJSONCount("data", 0)

	path := fmt.Sprintf("/api/v1/me/applications/%d", applicationID)
	otherClient.GetJSON(path).AssertNotFound()
	otherClient.PatchJSON(path, map[string]any{"status": "ready"}).AssertNotFound()
	otherClient.DeleteJSON(path, nil).AssertNotFound()
	otherClient.GetJSON(path + "/documents").AssertNotFound()

	documentPath := fmt.Sprintf("/api/v1/me/documents/%d", documentID)
	otherClient.GetJSON(documentPath).AssertNotFound()
	otherClient.PatchJSON(documentPath, map[string]any{"status": "ready"}).AssertNotFound()
	otherClient.Upload(documentPath+"/upload", nil, webtest.FakeImage("file", "passport.png", 8, 8)).AssertNotFound()
	otherClient.DeleteJSON(documentPath+"/upload", nil).AssertNotFound()
}

func TestUsersCanUpdateTheStatusAndNoteOfADocument(t *testing.T) {
	client := tests.New(t)
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	created := client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
	}).AssertCreated()
	application := created.JSON[map[string]any]()["data"].(map[string]any)
	documentID := int64(application["documents"].([]any)[0].(map[string]any)["id"].(float64))
	path := fmt.Sprintf("/api/v1/me/documents/%d", documentID)

	client.PatchJSON(path, map[string]any{
		"status": "ready",
		"note":   "scanned at the office",
	}).AssertOK().
		AssertJSONPath("data.status", "ready").
		AssertJSONPath("data.note", "scanned at the office")

	client.PatchJSON(path, map[string]any{"status": "bogus"}).
		AssertUnprocessable().
		AssertInvalid("status")

	client.PatchJSON(path, map[string]any{"status": "uploaded"}).
		AssertOK().
		AssertJSONPath("data.status", "uploaded").
		AssertJSONPath("data.file_path", nil)
}

func TestUsersCanUploadAndReplaceADocumentFile(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk())
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	created := client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
	}).AssertCreated()
	application := created.JSON[map[string]any]()["data"].(map[string]any)
	applicationID := int64(application["id"].(float64))
	documentID := int64(application["documents"].([]any)[0].(map[string]any)["id"].(float64))
	path := fmt.Sprintf("/api/v1/me/documents/%d/upload", documentID)

	uploaded := client.Upload(path, nil, webtest.FakeImage("file", "passport.png", 64, 64)).
		AssertOK()

	data := uploaded.JSON[map[string]any]()["data"].(map[string]any)
	if status := data["status"]; status != "uploaded" {
		t.Fatalf("expected the document to be uploaded, got %v", status)
	}

	firstPath, _ := data["file_path"].(string)
	if firstPath == "" {
		t.Fatal("expected a stored file path")
	}
	if want := fmt.Sprintf("documents/%d/%d/", user.ID, applicationID); !strings.HasPrefix(firstPath, want) {
		t.Fatalf("expected the file under %s, got %s", want, firstPath)
	}
	client.Disk("local").AssertExists(firstPath)

	replaced := client.Upload(path, nil, webtest.FakeImage("file", "renewed.png", 32, 32)).
		AssertOK()
	secondPath, _ := replaced.JSON[map[string]any]()["data"].(map[string]any)["file_path"].(string)
	if secondPath == "" || secondPath == firstPath {
		t.Fatalf("expected a new stored path, got %q (was %q)", secondPath, firstPath)
	}
	client.Disk("local").AssertMissing(firstPath)
	client.Disk("local").AssertExists(secondPath)
}

func TestDocumentUploadsRejectMissingInvalidAndOversizedFiles(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk())
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	created := client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
	}).AssertCreated()
	application := created.JSON[map[string]any]()["data"].(map[string]any)
	documentID := int64(application["documents"].([]any)[0].(map[string]any)["id"].(float64))
	path := fmt.Sprintf("/api/v1/me/documents/%d/upload", documentID)

	client.Upload(path, nil).
		AssertUnprocessable().
		AssertInvalid("file")

	client.Upload(path, nil, webtest.FakeFile("file", "notes.txt", 1)).
		AssertUnprocessable().
		AssertInvalid("file")

	client.Upload(path, nil, webtest.FakeFile("file", "large.pdf", 10241)).
		AssertUnprocessable().
		AssertInvalid("file")

	client.AssertDatabaseCount("user_documents", 8)
}

func TestDeletingAnUploadResetsTheDocumentToMissing(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk())
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	created := client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
	}).AssertCreated()
	application := created.JSON[map[string]any]()["data"].(map[string]any)
	documentID := int64(application["documents"].([]any)[0].(map[string]any)["id"].(float64))
	path := fmt.Sprintf("/api/v1/me/documents/%d", documentID)

	uploaded := client.Upload(path+"/upload", nil, webtest.FakeImage("file", "passport.png", 16, 16)).AssertOK()
	storedPath, _ := uploaded.JSON[map[string]any]()["data"].(map[string]any)["file_path"].(string)
	client.Disk("local").AssertExists(storedPath)

	client.DeleteJSON(path+"/upload", nil).
		AssertOK().
		AssertJSONPath("data.status", "missing").
		AssertJSONPath("data.file_path", nil)

	client.Disk("local").AssertMissing(storedPath)
	client.AssertDatabaseMissing("user_documents", db.Values{"id": documentID, "status": "uploaded"})
}

func TestDeletingAnApplicationRemovesItsStoredFiles(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk())
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")
	user := client.Create(factories.User)
	client = client.WithToken(loginToken(t, client, user.Email))

	created := client.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
	}).AssertCreated()
	application := created.JSON[map[string]any]()["data"].(map[string]any)
	applicationID := int64(application["id"].(float64))
	documentID := int64(application["documents"].([]any)[0].(map[string]any)["id"].(float64))

	uploaded := client.Upload(fmt.Sprintf("/api/v1/me/documents/%d/upload", documentID), nil,
		webtest.FakeImage("file", "passport.png", 16, 16)).AssertOK()
	storedPath, _ := uploaded.JSON[map[string]any]()["data"].(map[string]any)["file_path"].(string)

	client.DeleteJSON(fmt.Sprintf("/api/v1/me/applications/%d", applicationID), nil).AssertNoContent()
	client.Disk("local").AssertMissing(storedPath)
	client.AssertDatabaseCount("user_documents", 0)
}

// scholarshipIDBySlug reads a scholarship's id from the public detail endpoint.
func scholarshipIDBySlug(t *testing.T, client *laraveltest.Client, slug string) int64 {
	t.Helper()

	data := client.GetJSON("/api/v1/scholarships/" + slug).AssertOK().JSON[map[string]any]()["data"].(map[string]any)

	return int64(data["id"].(float64))
}

// firstScholarshipID reads the first scholarship's id from the public list.
func firstScholarshipID(t *testing.T, client *laraveltest.Client) int64 {
	t.Helper()

	items := client.GetJSON("/api/v1/scholarships").AssertOK().JSON[map[string]any]()["data"].([]any)
	if len(items) == 0 {
		t.Fatal("expected the seeded catalog to be listed")
	}

	return int64(items[0].(map[string]any)["id"].(float64))
}
