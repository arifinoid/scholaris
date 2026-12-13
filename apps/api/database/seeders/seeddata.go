package seeders

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// seedRecord is one scholarship entry in data/scholarships.seed.json.
type seedRecord struct {
	Slug       string     `json:"slug"`
	Name       string     `json:"name"`
	Provider   string     `json:"provider"`
	Country    string     `json:"country"`
	Level      string     `json:"level"`
	Funding    string     `json:"funding"`
	Status     string     `json:"status"`
	DeadlineAt *time.Time `json:"deadline_at"`
	URL        *string    `json:"url"`
	SourceName *string    `json:"source_name"`
}

type seedFile struct {
	Scholarships []seedRecord `json:"scholarships"`
}

// loadSeed reads the seed catalog. The app lives in apps/api, while the seed
// file lives at the repository root in data/, so resolve it by walking up from
// the working directory. SCHOLARIS_SEED_PATH overrides the search.
func loadSeed() ([]seedRecord, error) {
	path, err := seedPath()
	if err != nil {
		return nil, err
	}

	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read seed file %s: %w", path, err)
	}

	var file seedFile
	if err := json.Unmarshal(raw, &file); err != nil {
		return nil, fmt.Errorf("parse seed file %s: %w", path, err)
	}

	return file.Scholarships, nil
}

func seedPath() (string, error) {
	if path := os.Getenv("SCHOLARIS_SEED_PATH"); path != "" {
		return path, nil
	}

	for _, candidate := range []string{
		filepath.Join("data", "scholarships.seed.json"),
		filepath.Join("..", "..", "..", "data", "scholarships.seed.json"),
	} {
		if _, err := os.Stat(candidate); err == nil {
			return candidate, nil
		}
	}

	dir, err := os.Getwd()
	if err != nil {
		return "", err
	}

	for range 8 {
		candidate := filepath.Join(dir, "data", "scholarships.seed.json")
		if _, err := os.Stat(candidate); err == nil {
			return candidate, nil
		}

		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}

	return "", fmt.Errorf("scholarships.seed.json not found; set SCHOLARIS_SEED_PATH to its absolute path")
}

// seedSourceKey returns the source name a scholarship belongs to. The catalog
// leaves source_name empty, so fall back to the provider.
func seedSourceKey(record seedRecord) string {
	if record.SourceName != nil && strings.TrimSpace(*record.SourceName) != "" {
		return strings.TrimSpace(*record.SourceName)
	}

	return strings.TrimSpace(record.Provider)
}

// slugify turns a name into a stable scraper key.
func slugify(name string) string {
	var b strings.Builder

	for _, r := range strings.ToLower(name) {
		switch {
		case r >= 'a' && r <= 'z', r >= '0' && r <= '9':
			b.WriteRune(r)
		default:
			b.WriteRune('-')
		}
	}

	return strings.Trim(b.String(), "-")
}
