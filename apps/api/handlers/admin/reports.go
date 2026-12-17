package admin

import (
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// reportFilters are the query parameters the report list accepts.
type reportFilters struct {
	Status        string `json:"status"`
	ScholarshipID int64  `json:"scholarship_id"`
}

type reportMeta struct {
	CurrentPage int  `json:"current_page"`
	From        *int `json:"from"`
	To          *int `json:"to"`
	PerPage     int  `json:"per_page"`
	LastPage    int  `json:"last_page"`
	Total       int  `json:"total"`
}

type reportEnvelope struct {
	Data []report   `json:"data"`
	Meta reportMeta `json:"meta"`
}

// reporter is the subset of a user the moderation queue may see. Serializing
// the whole models.User would hand every admin the reporter's account email,
// locale and Google id.
type reporter struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

// report is one correction report as the admin API renders it.
type report struct {
	ID            int64                   `json:"id"`
	UserID        int64                   `json:"user_id"`
	ScholarshipID int64                   `json:"scholarship_id"`
	Field         string                  `json:"field"`
	Message       string                  `json:"message"`
	Status        models.CorrectionStatus `json:"status"`
	ReviewedBy    *int64                  `json:"reviewed_by"`
	CreatedAt     time.Time               `json:"created_at"`
	UpdatedAt     time.Time               `json:"updated_at"`
	User          *reporter               `json:"user,omitzero"`
	Scholarship   *models.Scholarship     `json:"scholarship,omitzero"`
}

func reportItem(row models.CorrectionReport) report {
	item := report{
		ID:            row.ID,
		UserID:        row.UserID,
		ScholarshipID: row.ScholarshipID,
		Field:         row.Field,
		Message:       row.Message,
		Status:        row.Status,
		ReviewedBy:    row.ReviewedBy,
		CreatedAt:     row.CreatedAt,
		UpdatedAt:     row.UpdatedAt,
		Scholarship:   row.Scholarship,
	}

	if row.User != nil {
		item.User = &reporter{ID: row.User.ID, Name: row.User.Name}
	}

	return item
}

func reports(rows []models.CorrectionReport) []report {
	items := make([]report, 0, len(rows))
	for _, row := range rows {
		items = append(items, reportItem(row))
	}

	return items
}

// ReportsIndex lists correction reports newest first, with the reporter and
// scholarship eager-loaded. It may be filtered by status and scholarship.
func ReportsIndex(r *web.Request) *web.Response {
	filters, err := r.Query[reportFilters]()
	if err != nil {
		return web.Fail(err)
	}

	query := model.Query[models.CorrectionReport]().With("user", "scholarship")

	if filters.Status != "" {
		query = query.WhereEq("status", models.CorrectionStatus(filters.Status))
	}
	if filters.ScholarshipID != 0 {
		query = query.WhereEq("scholarship_id", filters.ScholarshipID)
	}

	paginator, err := query.OrderByDesc("created_at").Paginate(r, r.Page(perPage(r)))
	if err != nil {
		return web.Fail(err)
	}

	items := paginator.Items()
	from, to := 0, 0
	if len(items) > 0 {
		from = (paginator.CurrentPage()-1)*paginator.PerPage() + 1
		to = from + len(items) - 1
	}

	return web.JSON(reportEnvelope{
		Data: reports(items),
		Meta: reportMeta{
			CurrentPage: paginator.CurrentPage(),
			From:        &from,
			To:          &to,
			PerPage:     paginator.PerPage(),
			LastPage:    paginator.LastPage(),
			Total:       paginator.Total(),
		},
	})
}

// ReportsShow returns one correction report with its reporter and the flagged
// scholarship eager-loaded. The moderation screen opens a report from a
// notification or a shared link, so it cannot rely on the row being on the
// first page of the list.
func ReportsShow(r *web.Request) *web.Response {
	report, err := model.Query[models.CorrectionReport]().
		With("user", "scholarship").
		FromRoute(r, "id")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": reportItem(report)})
}

// UpdateReport is the moderation payload for a correction report.
type UpdateReport struct {
	Status string `json:"status"`
}

func (f *UpdateReport) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Status,
			rule.Required,
			rule.In(string(models.CorrectionApproved), string(models.CorrectionRejected)),
		),
	)
}

// ReportsUpdate approves or rejects a correction report and records the
// reviewing admin.
func ReportsUpdate(r *web.Request) *web.Response {
	report, err := model.FromRoute[models.CorrectionReport](r, "id")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateReport]()
	if err != nil {
		return web.Fail(err)
	}

	// Reviewing is a one-shot transition; a second call would silently rewrite
	// who reviewed the report and when.
	if report.Status != models.CorrectionPending {
		return web.Invalid("status", "This report has already been reviewed.")
	}

	admin := models.CurrentUser(r)
	if err := model.Update(r, &report, db.Values{
		"status":      models.CorrectionStatus(form.Status),
		"reviewed_by": admin.ID,
	}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": reportItem(report)})
}
