package seeders

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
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
	// ExternalID is the identity the source's adapter gives the same scholarship.
	// A curated row that does not carry it is invisible to the scraper, which then
	// writes a second row for the scholarship instead of refreshing the first.
	ExternalID *string `json:"external_id"`
	// VerifiedAt records when the row was last checked against its official
	// source. A row may only be published with a verified deadline.
	VerifiedAt *time.Time `json:"verified_at"`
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

// adapterSource is a seed source that has a scraper adapter.
type adapterSource struct {
	Key      string
	URL      string
	Interval int
}

// adapterSources maps a seed provider to its adapter. The key is the
// scraper_key the adapters register under, so a seeded source is scrapable.
var adapterSources = map[string]adapterSource{
	"Hungarian Government":      {Key: "stipendium-hungaricum", URL: "https://apply.stipendiumhungaricum.hu/", Interval: 1440},
	"DFAT Australia":            {Key: "australia-awards", URL: "https://www.dfat.gov.au/people-to-people/australia-awards/australia-awards-scholarships", Interval: 1440},
	"NIIED / Korean Government": {Key: "study-in-korea", URL: "https://www.studyinkorea.go.kr/ko/plan/scholarship.do", Interval: 1440},
	"YTB / TDV / Ibn Haldun":    {Key: "turkiye-burslari", URL: "https://www.turkiyeburslari.gov.tr/fulltimeprograms", Interval: 60},
	"Swedish Institute":         {Key: "si-scholarship", URL: "https://si.se/en/apply/scholarships/swedish-institute-scholarships-for-global-professionals/", Interval: 1440},
	"King Abdullah University of Science and Technology (KAUST)": {
		Key: "kaust", URL: "https://admissions.kaust.edu.sa/how-to-apply/admission-timelines", Interval: 1440,
	},
	"New Zealand Government": {Key: "manaaki-new-zealand", URL: "https://www.nzscholarships.govt.nz/international-tertiary-students/", Interval: 1440},
	"U.S. Department of State / AMINEF": {
		Key: "fulbright-indonesia", URL: "https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/fulbright-masters-degree-scholarship/", Interval: 1440,
	},
	"French Ministry for Europe and Foreign Affairs (Campus France)": {
		Key: "eiffel-excellence", URL: "https://www.campusfrance.org/en/eiffel-scholarship-program-of-excellence", Interval: 1440,
	},
	"OeAD — Austrian Agency for Education and Internationalisation": {
		Key: "oead-ernst-mach", URL: "https://oead.at/en/study-research-teaching/overview-grants-and-scholarships/ernst-mach-grant", Interval: 1440,
	},
}

// sourceScraperKey returns the scraper_key for a seed source, using the
// adapter key when the source has one.
func sourceScraperKey(name string) string {
	if adapter, ok := adapterSources[name]; ok {
		return adapter.Key
	}

	return slugify(name)
}

// sourceURL returns the adapter URL for a seed source, or "".
func sourceURL(name string) string {
	if adapter, ok := adapterSources[name]; ok {
		return adapter.URL
	}

	return ""
}

// sourceInterval returns the scrape interval for a seed source, or 0 to use
// the column default.
func sourceInterval(name string) int {
	if adapter, ok := adapterSources[name]; ok {
		return adapter.Interval
	}

	return 0
}

// findOrCreateSource loads a seed source by its provider name, creating it on
// first seed. The name is the identity, not the scraper_key: the key is derived
// from the name and changes when a provider gains an adapter, so matching on the
// key alone strands the previous row as a second source that no adapter can
// scrape. A URL an admin already entered is never overwritten.
func findOrCreateSource(ctx context.Context, name, country string) (models.Source, error) {
	key := sourceScraperKey(name)

	matches, err := model.Query[models.Source]().WhereEq("name", name).Get(ctx)
	if err != nil {
		return models.Source{}, err
	}

	var source models.Source

	if len(matches) == 0 {
		// No row carries this provider name. Fall back to the key so a source an
		// admin renamed is matched rather than duplicated.
		source, err = model.Query[models.Source]().WhereEq("scraper_key", key).First(ctx)
		if err == nil {
			return fillSource(ctx, source, name)
		}
		if !db.IsNotFound(err) {
			return models.Source{}, err
		}

		source = models.Source{
			Name:                  name,
			URL:                   sourceURL(name),
			Country:               country,
			ScraperKey:            key,
			HealthStatus:          models.HealthUnknown,
			ScrapeIntervalMinutes: sourceInterval(name),
			IsActive:              true,
		}

		if err := model.Create(ctx, &source); err != nil {
			return models.Source{}, err
		}

		return source, nil
	}

	// Prefer the row that already carries the canonical key, so an orphan left
	// behind by an older key is the one that goes.
	source = matches[0]
	for _, candidate := range matches {
		if candidate.ScraperKey == key {
			source = candidate
			break
		}
	}

	source, err = fillSource(ctx, source, name)
	if err != nil {
		return models.Source{}, err
	}

	// Reassign the orphans' scholarships before deleting them, so merging a stale
	// key into its replacement never leaves a scholarship unsourced.
	for _, stale := range matches {
		if stale.ID == source.ID {
			continue
		}

		if _, err := model.Query[models.Scholarship]().WhereEq("source_id", stale.ID).
			Update(ctx, db.Values{"source_id": source.ID}); err != nil {
			return models.Source{}, err
		}

		if _, err := model.Query[models.Source]().WhereEq("id", stale.ID).Delete(ctx); err != nil {
			return models.Source{}, err
		}
	}

	return source, nil
}

// fillSource adopts the derived scraper key for a seed source and fills the URL
// and scrape interval the seed knows about, leaving an admin's values alone.
func fillSource(ctx context.Context, source models.Source, name string) (models.Source, error) {
	key := sourceScraperKey(name)

	values := db.Values{}

	if source.ScraperKey != key {
		values["scraper_key"] = key
	}
	if source.URL == "" {
		if url := sourceURL(name); url != "" {
			values["url"] = url
		}
	}
	if source.ScrapeIntervalMinutes == 0 {
		if interval := sourceInterval(name); interval != 0 {
			values["scrape_interval_minutes"] = interval
		}
	}

	if len(values) > 0 {
		if err := model.Update(ctx, &source, values); err != nil {
			return models.Source{}, err
		}
	}

	return source, nil
}
