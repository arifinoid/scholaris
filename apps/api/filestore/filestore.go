// Package filestore is the application's single seam for document storage.
package filestore

import (
	"context"
	"fmt"

	"go.laravel.com/storage"
	"go.laravel.com/web"
)

// Store saves an uploaded document on the default disk under
// documents/{userID}/{applicationID}/ and returns the stored path.
func Store(ctx context.Context, userID, applicationID int64, file *web.Upload) (string, error) {
	return file.Store(ctx, storage.From(ctx), fmt.Sprintf("documents/%d/%d", userID, applicationID))
}

// Delete removes a stored document. A nil or empty path is a no-op; a delete
// failure is ignored, matching the current behaviour.
func Delete(ctx context.Context, path *string) {
	if path == nil || *path == "" {
		return
	}

	_ = storage.Delete(ctx, *path)
}

// Download returns the response that streams one stored document as an
// attachment. A missing file answers 404.
func Download(ctx context.Context, path, filename string) *web.Response {
	return web.DiskDownload(storage.From(ctx), path, filename)
}
