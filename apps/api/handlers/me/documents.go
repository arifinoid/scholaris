package me

import (
	"fmt"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/storage"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// ApplicationDocuments lists the document checklist of one tracked application.
func ApplicationDocuments(r *web.Request) *web.Response {
	application, fail := ownedApplication(r, r.PathValue("id"))
	if fail != nil {
		return fail
	}

	documents := application.UserDocuments
	sortDocuments(documents)

	data := make([]applicationDocument, 0, len(documents))
	for _, document := range documents {
		data = append(data, serializeDocument(document))
	}

	return web.JSON(map[string]any{"data": data})
}

// UpdateDocument is the patch payload for one checklist document.
type UpdateDocument struct {
	Status validation.Sometimes[string]  `json:"status"`
	Note   validation.Sometimes[*string] `json:"note"`
}

func (f *UpdateDocument) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Status, rule.Filled, rule.In(documentStatuses()...)),
		rule.Field(&f.Note, rule.Max(5000)),
	)
}

// StoreUpload is the multipart upload payload.
type StoreUpload struct {
	File *web.Upload `json:"file"`
}

func (f *StoreUpload) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.File,
			rule.Required,
			rule.Max(10240),
			rule.Mimes("pdf", "png", "jpg", "jpeg"),
		),
	)
}

// DocumentShow returns one checklist document.
func DocumentShow(r *web.Request) *web.Response {
	document, fail := ownedDocument(r, r.PathValue("id"))
	if fail != nil {
		return fail
	}

	return web.JSON(map[string]any{"data": serializeDocument(document)})
}

// DocumentUpdate changes a document's status or note.
func DocumentUpdate(r *web.Request) *web.Response {
	document, fail := ownedDocument(r, r.PathValue("id"))
	if fail != nil {
		return fail
	}

	var form UpdateDocument
	if err := r.ValidateInto(&form); err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &document, db.Values{
		"status": form.Status,
		"note":   form.Note,
	}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": serializeDocument(document)})
}

// DocumentUpload stores an uploaded file and marks the document uploaded.
func DocumentUpload(r *web.Request) *web.Response {
	user := current(r)

	document, fail := ownedDocument(r, r.PathValue("id"))
	if fail != nil {
		return fail
	}

	form, err := r.Validate[StoreUpload]()
	if err != nil {
		return web.Fail(err)
	}

	deleteFile(r, document.FilePath)

	path, err := form.File.Store(r, storage.From(r), fmt.Sprintf("documents/%d/%d", user.ID, document.UserApplicationID))
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &document, db.Values{
		"file_path": path,
		"status":    models.DocumentUploaded,
	}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": serializeDocument(document)})
}

// DocumentUploadDestroy removes the stored file and resets the document to
// missing.
func DocumentUploadDestroy(r *web.Request) *web.Response {
	document, fail := ownedDocument(r, r.PathValue("id"))
	if fail != nil {
		return fail
	}

	deleteFile(r, document.FilePath)

	if err := model.Update(r, &document, db.Values{
		"file_path": nil,
		"status":    models.DocumentMissing,
	}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": serializeDocument(document)})
}

// ownedDocument finds a checklist document by route id and confirms it belongs
// to the signed-in user through its application. A missing row or someone
// else's row is a 404.
func ownedDocument(r *web.Request, id string) (models.UserDocument, *web.Response) {
	document, err := model.Find[models.UserDocument](r, id)
	if err != nil {
		return document, web.Fail(err)
	}

	application, err := model.Find[models.UserApplication](r, document.UserApplicationID)
	if err != nil || application.UserID != current(r).ID {
		return document, web.Abort(http.StatusNotFound)
	}

	if err := model.Load(r, &document, "document_requirement"); err != nil {
		return document, web.Fail(err)
	}

	return document, nil
}

func deleteFile(r *web.Request, path *string) {
	if path == nil || *path == "" {
		return
	}

	_ = storage.Delete(r, *path)
}
