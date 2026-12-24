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

// ManaakiNewZealand scrapes the New Zealand Government's Manaaki New Zealand
// Scholarships page, which describes one tertiary intake.
type ManaakiNewZealand struct{}

func (ManaakiNewZealand) Key() string { return "manaaki-new-zealand" }

func (ManaakiNewZealand) BaseURL() string {
	return "https://www.nzscholarships.govt.nz/international-tertiary-students/"
}

func (a ManaakiNewZealand) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a ManaakiNewZealand) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	// The page repeats its copy inside a JSON payload in a script, so script and
	// style content is dropped before the closing date is read.
	stripScripts(doc)

	deadline, err := manaakiDeadline(doc)
	if err != nil {
		return nil, err
	}

	return []Item{
		{
			ExternalID: "manaaki-tertiary",
			Name:       "Manaaki New Zealand Scholarships",
			Provider:   "New Zealand Government",
			Country:    "New Zealand",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: deadline,
			URL:        a.BaseURL(),
			Language:   Ptr("English"),
		},
	}, nil
}

func (ManaakiNewZealand) Sanity(items []Item) error { return RequireItems(items) }

// manaakiDeadline reads the closing date from the intake heading. The heading
// names both the opening and the closing date, so the match is anchored to
// "close on" to avoid taking the opening date. A page with no readable closing
// date is an error: a nil deadline would overwrite a value an admin verified.
func manaakiDeadline(doc *html.Node) (*time.Time, error) {
	for _, heading := range FindAll(doc, "h2", "") {
		match := manaakiClosingPattern.FindStringSubmatch(Text(heading))
		if match == nil {
			continue
		}

		if date := manaakiDate(match[1], match[2], match[3]); date != nil {
			return date, nil
		}
	}

	return nil, fmt.Errorf("scraper: the Manaaki New Zealand page publishes no readable closing deadline")
}

var manaakiClosingPattern = regexp.MustCompile(`(?i)close on\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})`)

// stripScripts removes script and style elements from a parsed page.
func stripScripts(doc *html.Node) {
	var strip func(*html.Node)

	strip = func(n *html.Node) {
		for child := n.FirstChild; child != nil; {
			next := child.NextSibling

			if child.Type == html.ElementNode && (strings.EqualFold(child.Data, "script") || strings.EqualFold(child.Data, "style")) {
				n.RemoveChild(child)
			} else {
				strip(child)
			}

			child = next
		}
	}

	strip(doc)
}

// manaakiDate parses a day, month name, and year into a UTC midnight time.
func manaakiDate(day, month, year string) *time.Time {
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
