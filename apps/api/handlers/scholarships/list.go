package scholarships

import (
	"go.laravel.com/model"
	"go.laravel.com/pagination"
	"go.laravel.com/web"

	"app/models"
)

// Filters are the query parameters the list endpoint accepts.
type Filters struct {
	Country string `json:"country"`
	Level   string `json:"level"`
	Status  string `json:"status"`
	Q       string `json:"q"`
	Sort    string `json:"sort"`
}

type meta struct {
	CurrentPage int  `json:"current_page"`
	From        *int `json:"from"`
	To          *int `json:"to"`
	PerPage     int  `json:"per_page"`
	LastPage    int  `json:"last_page"`
	Total       int  `json:"total"`
}

type envelope struct {
	Data any  `json:"data"`
	Meta meta `json:"meta"`
}

// Index lists scholarships with basic filters and pagination. The response is
// always { data, meta }.
func Index(r *web.Request) *web.Response {
	filters, err := r.Query[Filters]()
	if err != nil {
		return web.Fail(err)
	}

	query := model.Query[models.Scholarship]()

	if filters.Country != "" {
		query = query.WhereEq("country", filters.Country)
	}
	if filters.Level != "" {
		query = query.WhereEq("level", models.Level(filters.Level))
	}
	if filters.Status != "" {
		query = query.WhereEq("status", models.ScholarshipStatus(filters.Status))
	}
	if filters.Q != "" {
		query = query.WhereRaw("search_vector @@ plainto_tsquery('english', ?)", filters.Q)
	}

	switch filters.Sort {
	case "deadline":
		query = query.OrderBy("deadline_at")
	case "deadline_desc":
		query = query.OrderByDesc("deadline_at")
	default:
		query = query.OrderByDesc("created_at")
	}

	page := r.Page(15)
	paginator, err := query.Paginate(r, page)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(envelope{Data: paginator.Items(), Meta: buildMeta(paginator)})
}

func buildMeta[T any](paginator *pagination.Paginator[T]) meta {
	items := paginator.Items()
	from, to := 0, 0
	if len(items) > 0 {
		from = (paginator.CurrentPage()-1)*paginator.PerPage() + 1
		to = from + len(items) - 1
	}

	return meta{
		CurrentPage: paginator.CurrentPage(),
		From:        &from,
		To:          &to,
		PerPage:     paginator.PerPage(),
		LastPage:    paginator.LastPage(),
		Total:       paginator.Total(),
	}
}
