package me

import (
	"fmt"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/notifications"
)

// reportableFields are the scholarship fields a correction report may target.
var reportableFields = []string{
	"name",
	"provider",
	"country",
	"level",
	"funding",
	"status",
	"deadline_at",
	"announced_at",
	"duration",
	"language",
	"eligibility_summary",
	"benefits",
	"url",
	"other",
}

// StoreReport is the payload for a correction report about one scholarship
// field.
type StoreReport struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

func (f *StoreReport) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Field, rule.Required, rule.In(reportableFields...)),
		rule.Field(&f.Message, rule.Required, rule.Min(10), rule.Max(2000)),
	)
}

// ReportStore records a signed-in user's correction report and notifies every
// admin. The route is a public path guarded by the Bearer token middleware.
func ReportStore(r *web.Request) *web.Response {
	scholarship, err := model.FromRoute[models.Scholarship](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreReport]()
	if err != nil {
		return web.Fail(err)
	}

	user := current(r)

	pending, err := model.Query[models.CorrectionReport]().
		WhereEq("user_id", user.ID).
		WhereEq("scholarship_id", scholarship.ID).
		WhereEq("field", form.Field).
		WhereEq("status", string(models.CorrectionPending)).
		Exists(r)
	if err != nil {
		return web.Fail(err)
	}
	if pending {
		return web.Abortf(http.StatusConflict, "You already have a pending report for this field.")
	}

	report := models.CorrectionReport{
		UserID:        user.ID,
		ScholarshipID: scholarship.ID,
		Field:         form.Field,
		Message:       form.Message,
		Status:        models.CorrectionPending,
	}
	if err := model.Create(r, &report); err != nil {
		// Two concurrent reports can both pass the pending check above; the
		// partial unique index is what actually decides.
		if db.IsUniqueViolation(err) {
			return web.Abortf(http.StatusConflict, "You already have a pending report for this field.")
		}
		return web.Fail(err)
	}

	title := "New correction report"
	body := fmt.Sprintf("%s reported an issue with %q on %s: %s", user.Name, form.Field, scholarship.Name, form.Message)
	if err := notifications.NotifyAdmins(r, models.NotificationReport, title, body); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": report})
}
