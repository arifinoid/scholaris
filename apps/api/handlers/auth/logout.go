package auth

import (
	"go.laravel.com/web"
)

// Logout revokes the token that authorized the request.
func Logout(r *web.Request) *web.Response {
	Revoke(r)

	return web.JSON(map[string]string{"message": "Logged out"})
}
