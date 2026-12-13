package models

import "time"

// PersonalAccessToken is a stateless bearer token issued to an API client.
// Only the SHA-256 hash of the token is stored.
type PersonalAccessToken struct {
	ID         int64      `json:"id"`
	UserID     int64      `json:"user_id"`
	TokenHash  string     `json:"-"`
	Name       string     `json:"name"`
	Abilities  string     `json:"abilities" db:",default"`
	LastUsedAt *time.Time `json:"last_used_at"`
	ExpiresAt  *time.Time `json:"expires_at"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`

	// PlainText holds the token exactly once, when it is issued. It is never
	// stored in the database.
	PlainText string `json:"token,omitempty" db:"-"`

	User *User `json:"user,omitzero" model:"belongs_to"`
}
