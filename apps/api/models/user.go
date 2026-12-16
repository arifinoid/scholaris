package models

import (
	"context"
	"sort"
	"strconv"
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/mail"
)

// UserRole is the role assigned to a user account.
type UserRole string

const (
	RoleUser  UserRole = "user"
	RoleAdmin UserRole = "admin"
)

// DefaultReminderOffsets are the deadline alerts a new user receives: H-30,
// H-7, H-1, and at the deadline.
var DefaultReminderOffsets = []int{720, 168, 24, 0}

// User is an account that can sign in to the API.
type User struct {
	ID               int64          `json:"id"`
	Name             string         `json:"name"`
	Email            string         `json:"email"`
	EmailVerifiedAt  *time.Time     `json:"email_verified_at"`
	Password         string         `json:"-"`
	RememberToken    *string        `json:"-"`
	GoogleID         *string        `json:"google_id"`
	Locale           string         `json:"locale" db:",default"`
	Role             UserRole       `json:"role" db:",default"`
	RemindersEnabled bool           `json:"reminders_enabled" db:",default"`
	ReminderOffsets  db.JSON[[]int] `json:"reminder_offsets" db:",default"`
	CreatedAt        time.Time      `json:"created_at"`
	UpdatedAt        time.Time      `json:"updated_at"`
}

func (u User) AuthIdentifier() string {
	return strconv.FormatInt(u.ID, 10)
}

func (u User) AuthPassword() string {
	return u.Password
}

func (u User) AuthRememberToken() string {
	if u.RememberToken == nil {
		return ""
	}

	return *u.RememberToken
}

// MailAddress is the address reminder emails are sent to.
func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}

// ReminderOffsetList returns the user's offsets, falling back to the defaults
// when the account has none stored yet.
func (u User) ReminderOffsetList() []int {
	if len(u.ReminderOffsets.V) > 0 {
		return u.ReminderOffsets.V
	}

	return DefaultReminderOffsets
}

// NormalizeReminderOffsets sorts offsets descending and removes duplicates.
func NormalizeReminderOffsets(offsets []int) []int {
	seen := make(map[int]struct{}, len(offsets))
	normalized := make([]int, 0, len(offsets))
	for _, offset := range offsets {
		if _, ok := seen[offset]; ok {
			continue
		}
		seen[offset] = struct{}{}
		normalized = append(normalized, offset)
	}

	sort.Sort(sort.Reverse(sort.IntSlice(normalized)))

	return normalized
}

// UserResource is the public representation of an account. Login, registration,
// and the profile endpoint all return it, so a client sees one shape instead of
// the full model with its account bookkeeping.
type UserResource struct {
	ID               int64    `json:"id"`
	Name             string   `json:"name"`
	Email            string   `json:"email"`
	Locale           string   `json:"locale"`
	Role             UserRole `json:"role"`
	RemindersEnabled bool     `json:"reminders_enabled"`
	ReminderOffsets  []int    `json:"reminder_offsets"`
}

// Resource returns the public representation of the user.
func (u User) Resource() UserResource {
	return UserResource{
		ID:               u.ID,
		Name:             u.Name,
		Email:            u.Email,
		Locale:           u.Locale,
		Role:             u.Role,
		RemindersEnabled: u.RemindersEnabled,
		ReminderOffsets:  u.ReminderOffsetList(),
	}
}

func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
