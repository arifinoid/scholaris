package sources

import (
	"context"
	"fmt"
	"regexp"
	"strconv"
	"time"

	"golang.org/x/net/html"

	"app/models"
)

// FulbrightIndonesia scrapes the AMINEF Fulbright master's and doctoral page,
// which describes one scholarship for Indonesians.
type FulbrightIndonesia struct{}

func (FulbrightIndonesia) Key() string { return "fulbright-indonesia" }

func (FulbrightIndonesia) BaseURL() string {
	return "https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/fulbright-masters-degree-scholarship/"
}

func (a FulbrightIndonesia) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a FulbrightIndonesia) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	deadline, err := fulbrightDeadline(doc)
	if err != nil {
		return nil, err
	}

	return []Item{
		{
			ExternalID: "fulbright-masters-doctoral",
			Name:       "Fulbright Scholarship for Indonesians (Master's and Doctoral)",
			Provider:   "U.S. Department of State / AMINEF",
			Country:    "United States",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: deadline,
			URL:        a.BaseURL(),
			Language:   Ptr("English"),
		},
	}, nil
}

func (FulbrightIndonesia) Sanity(items []Item) error { return RequireItems(items) }

// fulbrightDeadline reads the deadline sentence. The page also carries a
// Timeline list with shorthand months (screening, interview), so the match is
// anchored to the sentence that states the submission deadline rather than any
// date on the page. A page with no readable deadline is an error.
func fulbrightDeadline(doc *html.Node) (*time.Time, error) {
	for _, paragraph := range FindAll(doc, "p", "") {
		match := fulbrightDeadlinePattern.FindStringSubmatch(Text(paragraph))
		if match == nil {
			continue
		}

		if date := fulbrightDate(match[1], match[2], match[3]); date != nil {
			return date, nil
		}
	}

	return nil, fmt.Errorf("scraper: the AMINEF Fulbright page publishes no readable application deadline")
}

var fulbrightDeadlinePattern = regexp.MustCompile(`(?i)deadline for submitting the application is\s+([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})`)

// fulbrightDate parses a month name, day, and year into a UTC midnight time. The
// page states a WIB time of day, which a date-only deadline cannot represent.
func fulbrightDate(month, day, year string) *time.Time {
	parsedMonth, err := time.Parse("January", month)
	if err != nil {
		return nil
	}

	d, err := strconv.Atoi(day)
	if err != nil {
		return nil
	}

	y, err := strconv.Atoi(year)
	if err != nil {
		return nil
	}

	utc := time.Date(y, parsedMonth.Month(), d, 0, 0, 0, 0, time.UTC)

	return &utc
}
