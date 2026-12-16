package sources

import (
	"context"
	"regexp"
	"strings"
	"time"

	"golang.org/x/net/html"

	"app/models"
)

// StipendiumHungaricum scrapes the Stipendium Hungaricum apply page. The page
// names one call for applications per degree level and lists the application
// timeline, so each level becomes an item sharing the same deadline.
type StipendiumHungaricum struct{}

func (StipendiumHungaricum) Key() string { return "stipendium-hungaricum" }

func (StipendiumHungaricum) BaseURL() string {
	return "https://stipendiumhungaricum.hu/apply/"
}

func (a StipendiumHungaricum) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a StipendiumHungaricum) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	deadline := firstTimelineDate(doc)

	items := make([]Item, 0)
	for _, label := range callLabels(doc) {
		items = append(items, Item{
			ExternalID: Slugify(label),
			Name:       "Stipendium Hungaricum – " + label,
			Provider:   "Tempus Public Foundation",
			Country:    "Hungary",
			Level:      hungarianLevel(label),
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: deadline,
			URL:        a.BaseURL(),
			Language:   Ptr("English"),
		})
	}

	return items, nil
}

func (StipendiumHungaricum) Sanity(items []Item) error { return RequireItems(items) }

// callLabels returns the programme labels from the "CALL FOR APPLICATIONS"
// buttons, split so that a combined BA/MA call yields one label per level.
func callLabels(doc *html.Node) []string {
	var labels []string
	seen := map[string]bool{}

	for _, strong := range FindAll(doc, "strong", "") {
		text := Text(strong)
		if !strings.HasPrefix(text, "CALL FOR APPLICATIONS") {
			continue
		}

		_, after, found := strings.Cut(text, "–")
		if !found {
			_, after, found = strings.Cut(text, "-")
			if !found {
				continue
			}
		}

		for _, label := range strings.Split(after, ",") {
			label = strings.TrimSpace(label)
			if label == "" || seen[label] {
				continue
			}

			seen[label] = true
			labels = append(labels, label)
		}
	}

	return labels
}

// firstTimelineDate returns the first ISO date in the application timeline,
// which is the deadline for submitting an application.
func firstTimelineDate(doc *html.Node) *time.Time {
	datePattern := regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

	for _, paragraph := range FindAll(doc, "p", "") {
		text := Text(paragraph)
		if !datePattern.MatchString(text) {
			continue
		}

		parsed, err := time.Parse("2006-01-02", text)
		if err != nil {
			continue
		}

		utc := parsed.UTC()

		return &utc
	}

	return nil
}

func hungarianLevel(label string) models.Level {
	switch {
	case strings.Contains(label, "BA"), strings.Contains(label, "BSC"):
		return models.LevelS1
	case strings.Contains(label, "MA"), strings.Contains(label, "MSC"):
		return models.LevelS2
	case strings.Contains(label, "DOCTOR"), strings.Contains(label, "PHD"):
		return models.LevelS3
	default:
		return models.LevelS1
	}
}
