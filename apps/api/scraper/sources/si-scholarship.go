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

// SIScholarship scrapes the Swedish Institute Scholarships for Global
// Professionals (SISGP) page, which describes one scholarship. The application
// window is published as a range, "8-24 February 2027", and the portal closes
// on the final day, so the deadline is the later day of that range.
type SIScholarship struct{}

func (SIScholarship) Key() string { return "si-scholarship" }

func (SIScholarship) BaseURL() string {
	return "https://si.se/en/apply/scholarships/swedish-institute-scholarships-for-global-professionals/"
}

func (a SIScholarship) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a SIScholarship) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	deadline, err := sisgpDeadline(doc)
	if err != nil {
		return nil, err
	}

	return []Item{
		{
			ExternalID: "sisgp",
			Name:       "Swedish Institute Scholarships for Global Professionals (SISGP)",
			Provider:   "Swedish Institute",
			Country:    "Sweden",
			Level:      models.LevelS2,
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			DeadlineAt: deadline,
			URL:        a.BaseURL(),
			Language:   Ptr("English"),
		},
	}, nil
}

func (SIScholarship) Sanity(items []Item) error { return RequireItems(items) }

// sisgpDeadline reads the application window from the page and returns its
// final day. A page with no readable window is an error: writing a nil deadline
// would erase a value an admin verified.
func sisgpDeadline(doc *html.Node) (*time.Time, error) {
	for _, node := range portalNodes(doc) {
		if deadline := windowEnd(Text(node)); deadline != nil {
			return deadline, nil
		}
	}

	return nil, fmt.Errorf("scraper: the SISGP page publishes no readable application deadline")
}

// portalNodes returns the list items and paragraphs that talk about the
// application portal, in document order.
func portalNodes(doc *html.Node) []*html.Node {
	var nodes []*html.Node

	Walk(doc, func(node *html.Node) bool {
		if node.Type != html.ElementNode {
			return true
		}

		if strings.EqualFold(node.Data, "li") || strings.EqualFold(node.Data, "p") {
			if strings.Contains(strings.ToLower(Text(node)), "portal") {
				nodes = append(nodes, node)
			}
		}

		return true
	})

	return nodes
}

// windowPattern matches a published application window such as
// "8-24 February 2027" or "8 – 24 February 2027".
var windowPattern = regexp.MustCompile(`(?i)(\d{1,2})\s*[-–]\s*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})`)

// windowEnd returns the final day of the last window written in value.
func windowEnd(value string) *time.Time {
	matches := windowPattern.FindAllStringSubmatch(value, -1)
	if matches == nil {
		return nil
	}

	last := matches[len(matches)-1]

	month, ok := months[strings.ToLower(last[3])]
	if !ok {
		return nil
	}

	day, err := strconv.Atoi(last[2])
	if err != nil {
		return nil
	}

	year, err := strconv.Atoi(last[4])
	if err != nil {
		return nil
	}

	deadline := time.Date(year, month, day, 0, 0, 0, 0, time.UTC)

	return &deadline
}
