package me

import (
	"strconv"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

// notificationResource is the public representation of an in-app notification.
type notificationResource struct {
	ID        int64      `json:"id"`
	Kind      string     `json:"kind"`
	Title     string     `json:"title"`
	Body      string     `json:"body"`
	ReadAt    *time.Time `json:"read_at"`
	CreatedAt time.Time  `json:"created_at"`
}

type notificationMeta struct {
	CurrentPage int  `json:"current_page"`
	From        *int `json:"from"`
	To          *int `json:"to"`
	PerPage     int  `json:"per_page"`
	LastPage    int  `json:"last_page"`
	Total       int  `json:"total"`
	UnreadCount int  `json:"unread_count"`
}

type notificationEnvelope struct {
	Data []notificationResource `json:"data"`
	Meta notificationMeta       `json:"meta"`
}

// NotificationIndex lists the signed-in user's notifications, newest first.
func NotificationIndex(r *web.Request) *web.Response {
	user := current(r)

	query := model.Query[models.Notification]().WhereEq("user_id", user.ID)
	if read, ok := notificationReadFilter(r); ok {
		if read {
			query = query.WhereNotNull("read_at")
		} else {
			query = query.WhereNull("read_at")
		}
	}

	paginator, err := query.OrderByDesc("created_at").Paginate(r, r.Page(notificationPerPage(r)))
	if err != nil {
		return web.Fail(err)
	}

	unread, err := model.Query[models.Notification]().
		WhereEq("user_id", user.ID).
		WhereNull("read_at").
		Count(r)
	if err != nil {
		return web.Fail(err)
	}

	items := paginator.Items()
	data := make([]notificationResource, 0, len(items))
	for i := range items {
		data = append(data, serializeNotification(&items[i]))
	}

	from, to := 0, 0
	if len(items) > 0 {
		from = (paginator.CurrentPage()-1)*paginator.PerPage() + 1
		to = from + len(items) - 1
	}

	return web.JSON(notificationEnvelope{
		Data: data,
		Meta: notificationMeta{
			CurrentPage: paginator.CurrentPage(),
			From:        &from,
			To:          &to,
			PerPage:     paginator.PerPage(),
			LastPage:    paginator.LastPage(),
			Total:       paginator.Total(),
			UnreadCount: unread,
		},
	})
}

// NotificationRead marks one of the signed-in user's notifications as read.
func NotificationRead(r *web.Request) *web.Response {
	notification, err := model.Query[models.Notification]().
		WhereEq("user_id", current(r).ID).
		Find(r, r.PathValue("id"))
	if err != nil {
		return web.Fail(err)
	}

	if notification.ReadAt == nil {
		readAt := date.Now(r).UTC()
		if err := model.Update(r, &notification, db.Values{"read_at": readAt}); err != nil {
			return web.Fail(err)
		}
		notification.ReadAt = &readAt
	}

	return web.JSON(map[string]any{"data": serializeNotification(&notification)})
}

func serializeNotification(notification *models.Notification) notificationResource {
	return notificationResource{
		ID:        notification.ID,
		Kind:      notification.Kind,
		Title:     notification.Title,
		Body:      notification.Body,
		ReadAt:    notification.ReadAt,
		CreatedAt: notification.CreatedAt,
	}
}

// notificationReadFilter reads the optional read=true|false query filter.
func notificationReadFilter(r *web.Request) (bool, bool) {
	raw := r.URL.Query().Get("read")
	if raw == "" {
		return false, false
	}

	read, err := strconv.ParseBool(raw)
	if err != nil {
		return false, false
	}

	return read, true
}

// notificationPerPage reads the requested page size, clamped to 1..100.
func notificationPerPage(r *web.Request) int {
	size, err := strconv.Atoi(r.URL.Query().Get("per_page"))
	if err != nil || size <= 0 {
		return 20
	}
	if size > 100 {
		return 100
	}

	return size
}
