package me

import (
	"net/http"
	"sort"
	"strconv"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/pagination"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/filestore"
	"app/models"
)

// StoreApplication is the create payload for a tracked application.
type StoreApplication struct {
	ScholarshipID int64   `json:"scholarship_id"`
	Status        string  `json:"status"`
	Notes         *string `json:"notes"`
}

func (f *StoreApplication) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.ScholarshipID, rule.Required, model.Exists[models.Scholarship]()),
		rule.Field(&f.Status, rule.Filled, rule.In(applicationStatuses()...)),
		rule.Field(&f.Notes, rule.Max(5000)),
	)
}

// UpdateApplication is the patch payload. Every field is optional; only the
// fields the request sends are written.
type UpdateApplication struct {
	Status      validation.Sometimes[string]     `json:"status"`
	CurrentStep validation.Sometimes[*int]       `json:"current_step"`
	Notes       validation.Sometimes[*string]    `json:"notes"`
	AppliedAt   validation.Sometimes[*time.Time] `json:"applied_at"`
}

func (f *UpdateApplication) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Status, rule.Filled, rule.In(applicationStatuses()...)),
		rule.Field(&f.Notes, rule.Max(5000)),
		rule.Field(&f.AppliedAt, rule.DateTime),
	)
}

// ApplicationIndex lists the signed-in user's applications with progress.
func ApplicationIndex(r *web.Request) *web.Response {
	paginator, err := applicationQuery(r).
		OrderByDesc("created_at").
		Paginate(r, r.Page(perPage(r)))
	if err != nil {
		return web.Fail(err)
	}

	return respondApplications(paginator)
}

// ApplicationStore tracks a scholarship and seeds its document checklist.
func ApplicationStore(r *web.Request) *web.Response {
	user := current(r)

	form, err := r.Validate[StoreApplication]()
	if err != nil {
		return web.Fail(err)
	}

	status := models.ApplicationResearching
	if form.Status != "" {
		status = models.ApplicationStatus(form.Status)
	}

	tracked, err := model.Query[models.UserApplication]().
		WhereEq("user_id", user.ID).
		WhereEq("scholarship_id", form.ScholarshipID).
		Exists(r)
	if err != nil {
		return web.Fail(err)
	}
	if tracked {
		return web.Fail(web.Errorf(http.StatusConflict, "You are already tracking this scholarship."))
	}

	application := models.UserApplication{
		UserID:        user.ID,
		ScholarshipID: form.ScholarshipID,
		Status:        status,
		Notes:         form.Notes,
	}
	if err := model.Create(r, &application); err != nil {
		return web.Fail(err)
	}

	if err := seedDocuments(r, application.ID, form.ScholarshipID); err != nil {
		return web.Fail(err)
	}

	created, fail := ownedApplication(r, strconv.FormatInt(application.ID, 10))
	if fail != nil {
		return fail
	}

	return web.Created(map[string]any{"data": serializeApplication(&created, true)})
}

// ApplicationShow returns one tracked application with its documents.
func ApplicationShow(r *web.Request) *web.Response {
	application, fail := ownedApplication(r, r.PathValue("id"))
	if fail != nil {
		return fail
	}

	return web.JSON(map[string]any{"data": serializeApplication(&application, true)})
}

// ApplicationUpdate changes one tracked application.
func ApplicationUpdate(r *web.Request) *web.Response {
	application, fail := ownedApplication(r, r.PathValue("id"))
	if fail != nil {
		return fail
	}

	var form UpdateApplication
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	values := db.Values{
		"status":       form.Status,
		"current_step": form.CurrentStep,
		"notes":        form.Notes,
		"applied_at":   form.AppliedAt,
	}
	if err := model.Update(r, &application, values); err != nil {
		return web.Fail(err)
	}

	updated, fail := ownedApplication(r, r.PathValue("id"))
	if fail != nil {
		return fail
	}

	return web.JSON(map[string]any{"data": serializeApplication(&updated, true)})
}

// ApplicationDestroy deletes a tracked application, its checklist rows, and
// any stored files.
func ApplicationDestroy(r *web.Request) *web.Response {
	application, fail := ownedApplication(r, r.PathValue("id"))
	if fail != nil {
		return fail
	}

	documents, err := model.Query[models.UserDocument]().
		WhereEq("user_application_id", application.ID).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}
	for _, document := range documents {
		filestore.Delete(r, document.FilePath)
	}

	if err := model.Delete(r, &application); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// applicationQuery scopes applications to the signed-in user and eager-loads
// the relations the resource representation needs.
func applicationQuery(r *web.Request) *model.Builder[models.UserApplication] {
	return model.Query[models.UserApplication]().
		WhereEq("user_id", current(r).ID).
		With("scholarship.source").
		WithQuery("user_documents", withDocumentRequirement)
}

// ownedApplication finds an application by route id, scoped to the signed-in
// user, so another user's row is a 404.
func ownedApplication(r *web.Request, id string) (models.UserApplication, *web.Response) {
	application, err := applicationQuery(r).Find(r, id)
	if err != nil {
		return application, web.Fail(err)
	}

	return application, nil
}

// seedDocuments inserts one missing checklist row per document requirement.
func seedDocuments(r *web.Request, applicationID, scholarshipID int64) error {
	requirements, err := model.Query[models.DocumentRequirement]().
		WhereEq("scholarship_id", scholarshipID).
		OrderBy("sort_order").
		Get(r)
	if err != nil {
		return err
	}

	documents := make([]models.UserDocument, 0, len(requirements))
	for _, requirement := range requirements {
		documents = append(documents, models.UserDocument{
			UserApplicationID: applicationID,
			DocumentID:        requirement.ID,
			Status:            models.DocumentMissing,
		})
	}

	return model.CreateMany(r, documents)
}

func withDocumentRequirement(q *model.Builder[models.UserDocument]) *model.Builder[models.UserDocument] {
	return q.With("document_requirement")
}

// perPage reads the requested page size, clamped to a sane range.
func perPage(r *web.Request) int {
	size, err := strconv.Atoi(r.URL.Query().Get("per_page"))
	if err != nil || size <= 0 {
		return 15
	}
	if size > 100 {
		return 100
	}

	return size
}

func applicationStatuses() []string {
	return []string{
		string(models.ApplicationResearching),
		string(models.ApplicationDocuments),
		string(models.ApplicationReady),
		string(models.ApplicationSubmitted),
		string(models.ApplicationInterview),
		string(models.ApplicationAccepted),
		string(models.ApplicationRejected),
		string(models.ApplicationWithdrawn),
	}
}

func documentStatuses() []string {
	return []string{
		string(models.DocumentMissing),
		string(models.DocumentDraft),
		string(models.DocumentReady),
		string(models.DocumentUploaded),
	}
}

func respondApplications(paginator *pagination.Paginator[models.UserApplication]) *web.Response {
	items := paginator.Items()
	data := make([]applicationResource, 0, len(items))
	for i := range items {
		data = append(data, serializeApplication(&items[i], false))
	}

	from, to := 0, 0
	if len(items) > 0 {
		from = (paginator.CurrentPage()-1)*paginator.PerPage() + 1
		to = from + len(items) - 1
	}

	return web.JSON(envelope{
		Data: data,
		Meta: meta{
			CurrentPage: paginator.CurrentPage(),
			From:        &from,
			To:          &to,
			PerPage:     paginator.PerPage(),
			LastPage:    paginator.LastPage(),
			Total:       paginator.Total(),
		},
	})
}

func serializeApplication(application *models.UserApplication, includeDocuments bool) applicationResource {
	documents := application.UserDocuments
	sortDocuments(documents)

	resource := applicationResource{
		ID:          application.ID,
		Status:      application.Status,
		CurrentStep: application.CurrentStep,
		Notes:       application.Notes,
		AppliedAt:   application.AppliedAt,
		CreatedAt:   application.CreatedAt,
		UpdatedAt:   application.UpdatedAt,
		Progress:    progressFor(documents),
	}
	if application.Scholarship != nil {
		resource.Scholarship = serializeScholarshipSummary(application.Scholarship)
	}
	if includeDocuments {
		resource.Documents = make([]applicationDocument, 0, len(documents))
		for _, document := range documents {
			resource.Documents = append(resource.Documents, serializeDocument(document))
		}
	}

	return resource
}

func sortDocuments(documents []models.UserDocument) {
	sort.SliceStable(documents, func(i, j int) bool {
		return requirementSortOrder(documents[i]) < requirementSortOrder(documents[j])
	})
}

func requirementSortOrder(document models.UserDocument) int {
	if document.DocumentRequirement == nil {
		return 0
	}

	return document.DocumentRequirement.SortOrder
}

func progressFor(documents []models.UserDocument) applicationProgress {
	progress := applicationProgress{Total: len(documents)}
	for _, document := range documents {
		switch document.Status {
		case models.DocumentReady:
			progress.Ready++
		case models.DocumentUploaded:
			progress.Uploaded++
		case models.DocumentMissing:
			progress.Missing++
		case models.DocumentDraft:
			progress.Draft++
		}
	}

	return progress
}

func serializeScholarshipSummary(scholarship *models.Scholarship) scholarshipSummary {
	summary := scholarshipSummary{
		ID:         scholarship.ID,
		Slug:       scholarship.Slug,
		Name:       scholarship.Name,
		Provider:   scholarship.Provider,
		Country:    scholarship.Country,
		Level:      scholarship.Level,
		Funding:    scholarship.Funding,
		Status:     scholarship.Status,
		DeadlineAt: scholarship.DeadlineAt,
		URL:        scholarship.URL,
	}
	if scholarship.Source != nil {
		summary.Source = &sourceSummary{
			ID:           scholarship.Source.ID,
			Name:         scholarship.Source.Name,
			URL:          scholarship.Source.URL,
			Country:      scholarship.Source.Country,
			HealthStatus: scholarship.Source.HealthStatus,
		}
	}

	return summary
}
