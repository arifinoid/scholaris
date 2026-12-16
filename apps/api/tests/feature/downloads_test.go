package feature_test

import (
	"fmt"
	"testing"

	"go.laravel.com/laraveltest"
	"go.laravel.com/webtest"

	"app/database/factories"
	"app/tests"
)

func TestAnOwnerCanDownloadTheirOwnUpload(t *testing.T) {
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

	uploaded := client.Upload(fmt.Sprintf("/api/v1/me/documents/%d/upload", documentID), nil,
		webtest.FakeImage("file", "passport.png", 64, 64)).AssertOK()
	data := uploaded.JSON[map[string]any]()["data"].(map[string]any)
	storedPath, _ := data["file_path"].(string)
	if storedPath == "" {
		t.Fatal("expected a stored file path")
	}

	res := client.Get(fmt.Sprintf("/api/v1/me/documents/%d/download", documentID)).AssertOK()

	if got := res.Header.Get("Content-Type"); got != "image/png" {
		t.Fatalf("expected the stored file's mime type image/png, got %q", got)
	}

	res.AssertDownload("Passport copy or national ID.png")
	client.Disk("local").AssertContents(storedPath, res.Body)
}

func TestDownloadingAnotherUsersDocumentIs404(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk())
	client.Seed("scholarships", "scholarshipdetails")
	scholarshipID := scholarshipIDBySlug(t, client, "stipendium-hungaricum")

	owner := client.Create(factories.User)
	ownerClient := client.WithToken(loginToken(t, client, owner.Email))

	created := ownerClient.PostJSON("/api/v1/me/applications", map[string]any{
		"scholarship_id": scholarshipID,
	}).AssertCreated()
	application := created.JSON[map[string]any]()["data"].(map[string]any)
	documentID := int64(application["documents"].([]any)[0].(map[string]any)["id"].(float64))

	other := client.Create(factories.User)
	otherClient := client.WithToken(loginToken(t, client, other.Email))

	otherClient.Get(fmt.Sprintf("/api/v1/me/documents/%d/download", documentID)).AssertNotFound()
}

func TestDownloadingADocumentWithoutAFileIs404(t *testing.T) {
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

	client.Get(fmt.Sprintf("/api/v1/me/documents/%d/download", documentID)).AssertNotFound()
}

func TestDocumentDownloadRequiresAToken(t *testing.T) {
	client := tests.New(t)

	client.Get("/api/v1/me/documents/1/download").AssertUnauthorized()
}
