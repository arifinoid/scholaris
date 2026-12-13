package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

// BearerToken is a stateless guard for API clients. It resolves the user from
// the SHA-256 hash of the Authorization: Bearer token. A missing or unknown
// token returns nil, nil so the request is treated as a guest.
func BearerToken(r *web.Request) (*models.User, error) {
	plaintext := r.BearerToken()
	if plaintext == "" {
		return nil, nil
	}

	pat, err := model.Query[models.PersonalAccessToken]().
		WhereEq("token_hash", hashToken(plaintext)).
		First(r)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	if pat.ExpiresAt != nil && pat.ExpiresAt.Before(date.Now(r)) {
		return nil, nil
	}

	user, err := model.Find[models.User](r, pat.UserID)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	// Best effort: record the use without failing the request.
	_ = model.Update(r, &pat, db.Values{"last_used_at": date.Now(r).UTC()})

	return &user, nil
}

// Issue creates and stores a new bearer token for user, returning the stored
// row with PlainText holding the token exactly once.
func Issue(r *web.Request, user *models.User, name string) (models.PersonalAccessToken, error) {
	plaintext, err := randomToken()
	if err != nil {
		return models.PersonalAccessToken{}, err
	}

	token := models.PersonalAccessToken{
		UserID:    user.ID,
		TokenHash: hashToken(plaintext),
		Name:      name,
		Abilities: "*",
		PlainText: plaintext,
	}

	if err := model.Create(r, &token); err != nil {
		return token, err
	}

	return token, nil
}

// Revoke deletes the token that authorized this request, if any.
func Revoke(r *web.Request) {
	plaintext := r.BearerToken()
	if plaintext == "" {
		return
	}

	token, err := model.Query[models.PersonalAccessToken]().
		WhereEq("token_hash", hashToken(plaintext)).
		First(r)
	if err != nil {
		return
	}

	_ = model.Delete(r, &token)
}

func hashToken(plaintext string) string {
	sum := sha256.Sum256([]byte(plaintext))

	return hex.EncodeToString(sum[:])
}

func randomToken() (string, error) {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}

	return hex.EncodeToString(raw), nil
}
