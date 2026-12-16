package models

import "time"

// PushPlatform is the operating system a push token was issued for.
type PushPlatform string

const (
	PlatformIOS     PushPlatform = "ios"
	PlatformAndroid PushPlatform = "android"
	PlatformWeb     PushPlatform = "web"
)

// PushToken is an Expo push token registered by a signed-in user.
type PushToken struct {
	ID        int64        `json:"id"`
	UserID    int64        `json:"user_id"`
	Token     string       `json:"token"`
	Platform  PushPlatform `json:"platform"`
	CreatedAt time.Time    `json:"created_at"`
	UpdatedAt time.Time    `json:"updated_at"`

	User *User `json:"user,omitzero" model:"belongs_to"`
}
