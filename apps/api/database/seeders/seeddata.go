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
	path, err := seedFilePath("scholarships.seed.json", "SCHOLARIS_SEED_PATH")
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

// documentRecord is one document requirement in the detail seed.
type documentRecord struct {
	Name        string  `json:"name"`
	IsRequired  bool    `json:"is_required"`
	Description *string `json:"description"`
	SortOrder   int     `json:"sort_order"`
}

// stepRecord is one application step in the detail seed.
type stepRecord struct {
	Order       int     `json:"order"`
	Title       string  `json:"title"`
	Description *string `json:"description"`
	OffsetDays  int     `json:"offset_days"`
}

// timelineRecord is one timeline event in the detail seed.
type timelineRecord struct {
	EventDate   *time.Time `json:"event_date"`
	Label       string     `json:"label"`
	Description *string    `json:"description"`
}

// detailRecord is the seed detail for one scholarship.
type detailRecord struct {
	Slug               string           `json:"slug"`
	DeadlineAt         *time.Time       `json:"deadline_at"`
	AnnouncedAt        *time.Time       `json:"announced_at"`
	URL                *string          `json:"url"`
	Language           *string          `json:"language"`
	EligibilitySummary *string          `json:"eligibility_summary"`
	Benefits           *string          `json:"benefits"`
	Documents          []documentRecord `json:"documents"`
	Steps              []stepRecord     `json:"steps"`
	Timeline           []timelineRecord `json:"timeline"`
}

type detailFile struct {
	Details []detailRecord `json:"details"`
}

// loadDetailSeed reads data/scholarship-details.seed.json.
// SCHOLARIS_DETAILS_SEED_PATH overrides the search.
func loadDetailSeed() ([]detailRecord, error) {
	path, err := seedFilePath("scholarship-details.seed.json", "SCHOLARIS_DETAILS_SEED_PATH")
	if err != nil {
		return nil, err
	}

	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read seed file %s: %w", path, err)
	}

	var file detailFile
	if err := json.Unmarshal(raw, &file); err != nil {
		return nil, fmt.Errorf("parse seed file %s: %w", path, err)
	}

	return file.Details, nil
}

// seedFilePath resolves a seed file by name. The app lives in apps/api, while
// seed files live at the repository root in data/, so walk up from the working
// directory. The environment variable overrides the search.
func seedFilePath(name, envVar string) (string, error) {
	if path := os.Getenv(envVar); path != "" {
		return path, nil
	}

	for _, candidate := range []string{
		filepath.Join("data", name),
		filepath.Join("..", "..", "..", "data", name),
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
		candidate := filepath.Join(dir, "data", name)
		if _, err := os.Stat(candidate); err == nil {
			return candidate, nil
		}

		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}

	return "", fmt.Errorf("%s not found; set %s to its absolute path", name, envVar)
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
