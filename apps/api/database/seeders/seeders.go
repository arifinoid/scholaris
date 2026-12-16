package seeders

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
)

var All = []laravel.Seeder{
	{Name: "database", Run: database, WithoutEvents: true},
	{Name: "sources", Run: sources, WithoutEvents: true},
	{Name: "scholarships", Run: scholarships, WithoutEvents: true},
	{Name: "scholarshipdetails", Run: scholarshipDetails, WithoutEvents: true},
}

// database seeds a known account for local development. It is safe to run
// repeatedly: the account is matched by email and left untouched if present.
func database(ctx context.Context) error {
	_, err := model.Query[models.User]().WhereEq("email", "test@example.com").First(ctx)
	if err == nil {
		return nil
	}

	_, err = factories.User.Create(ctx, func(user *models.User) {
		user.Name = "Test User"
		user.Email = "test@example.com"
	})

	return err
}
