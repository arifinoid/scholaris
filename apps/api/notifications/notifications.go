// Package notifications creates in-app notifications for a set of users.
package notifications

import (
	"context"

	"go.laravel.com/model"

	"app/models"
)

// NotifyAdmins inserts one in-app notification of the given kind for every
// admin.
func NotifyAdmins(ctx context.Context, kind models.NotificationKind, title, body string) error {
	admins, err := model.Query[models.User]().
		WhereEq("role", models.RoleAdmin).
		Get(ctx)
	if err != nil {
		return err
	}

	for i := range admins {
		notification := models.Notification{
			UserID: admins[i].ID,
			Kind:   string(kind),
			Title:  title,
			Body:   body,
		}
		if err := model.Create(ctx, &notification); err != nil {
			return err
		}
	}

	return nil
}
