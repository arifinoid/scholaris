package sources

import (
	"context"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"

	"golang.org/x/net/html"

	"app/models"
)

// EiffelExcellence scrapes the Campus France page for the France Excellence
// Eiffel Scholarship Programme. The page describes one programme with a single
// application deadline published in the campaign timeline.
type EiffelExcellence struct{}

func (EiffelExcellence) Key() string { return "eiffel-excellence" }

func (EiffelExcellence) BaseURL() string {
	return "https://www.campusfrance.org/en/eiffel-scholarship-program-of-excellence"
}

func (a EiffelExcellence) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a EiffelExcellence) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	deadline, err := eiffelDeadline(doc)
	if err != nil {
		return nil, err
	}

	return []Item{
		{
			ExternalID: "eiffel-excellence",
			Name:       "France Excellence Eiffel Scholarship Programme",
			Provider:   "French Ministry for Europe and Foreign Affairs (Campus France)",
			Country:    "France",
			Level:      models.LevelS2,
			Funding:    models.FundingPartial,
			Status:     models.ScholarshipOpen,
			DeadlineAt: deadline,
			URL:        a.BaseURL(),
			Language:   Ptr("English"),
		},
	}, nil
}

func (EiffelExcellence) Sanity(items []Item) error { return RequireItems(items) }

// eiffelDeadlinePattern matches the application deadline sentence in the
// campaign timeline. The label is matched explicitly so the call opening and
// the results publication elsewhere in the same list are not mistaken for it.
var eiffelDeadlinePattern = regexp.MustCompile(
	`(?i)deadline for the reception of applications[^:]*:\s*([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(\d{4})`,
)

// eiffelDeadline returns the application deadline from the campaign timeline.
// A page without a readable application deadline is an error: writing a nil
// deadline would erase a value an admin verified.
func eiffelDeadline(doc *html.Node) (*time.Time, error) {
	match := eiffelDeadlinePattern.FindStringSubmatch(Text(doc))
	if match == nil {
		return nil, fmt.Errorf("scraper: the Eiffel programme page publishes no readable application deadline")
	}

	month, ok := months[strings.ToLower(match[1])]
	if !ok {
		return nil, fmt.Errorf("scraper: the Eiffel programme page publishes no readable application deadline")
	}

	day, err := strconv.Atoi(match[2])
	if err != nil {
		return nil, fmt.Errorf("scraper: the Eiffel programme page publishes no readable application deadline")
	}

	year, err := strconv.Atoi(match[3])
	if err != nil {
		return nil, fmt.Errorf("scraper: the Eiffel programme page publishes no readable application deadline")
	}

	deadline := time.Date(year, month, day, 0, 0, 0, 0, time.UTC)

	return &deadline, nil
}
