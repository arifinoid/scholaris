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

// OeadErnstMach scrapes the OeAD Ernst Mach grant overview. The page is a
// sequence of grant sections, each an h2 headline followed by a body text div.
// Every grant states its closing date without a year, so the adapter resolves
// the day and month against a reference time.
type OeadErnstMach struct{}

func (OeadErnstMach) Key() string { return "oead-ernst-mach" }

func (OeadErnstMach) BaseURL() string {
	return "https://oead.at/en/study-research-teaching/overview-grants-and-scholarships/ernst-mach-grant"
}

func (a OeadErnstMach) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

// Parse resolves the year-less closing dates against the current time.
func (a OeadErnstMach) Parse(data []byte) ([]Item, error) {
	return a.ParseAt(data, time.Now())
}

// ParseAt resolves the year-less closing dates against now.
func (a OeadErnstMach) ParseAt(data []byte, now time.Time) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	items := make([]Item, 0)
	for _, section := range grantSections(doc) {
		month, day, ok := closingDate(section.body)
		if !ok {
			continue
		}

		kind := classifyGrant(section.name)

		deadline := resolveYearless(month, day, now)
		items = append(items, Item{
			ExternalID: grantExternalID(kind, section.name),
			Name:       section.name,
			Provider:   "OeAD — Austrian Agency for Education and Internationalisation",
			Country:    "Austria",
			Level:      grantLevel(kind),
			Funding:    models.FundingPartial,
			Status:     models.ScholarshipOpen,
			DeadlineAt: &deadline,
			URL:        a.BaseURL(),
			Language:   Ptr("English"),
		})
	}

	if len(items) == 0 {
		return nil, fmt.Errorf("scraper: the OeAD Ernst Mach page publishes no readable application deadline")
	}

	return items, nil
}

func (OeadErnstMach) Sanity(items []Item) error { return RequireItems(items) }

// grantSection is one grant heading paired with the body text that follows it.
type grantSection struct {
	name string
	body *html.Node
}

// grantSections pairs every grant headline with the first body text div that
// follows it. The Archive heading is skipped.
func grantSections(doc *html.Node) []grantSection {
	var sections []grantSection

	var heading string
	var pending bool

	Walk(doc, func(n *html.Node) bool {
		if n.Type != html.ElementNode {
			return true
		}

		switch {
		case n.Data == "h2" && hasClass(n, "headline"):
			heading = Text(n)
			pending = !strings.HasPrefix(strings.ToLower(heading), "archive:")
		case pending && n.Data == "div" && hasClass(n, "text__bodytext"):
			sections = append(sections, grantSection{name: heading, body: n})
			pending = false
		}

		return true
	})

	return sections
}

var closingDateLabel = regexp.MustCompile(`(?i)closing date for applications:`)

// Block elements are concatenated without a separating space, so a month name
// can run straight into the next word ("1st MarchFuther"). Matching the month
// names explicitly keeps the capture from swallowing that word.
const closingDateMonths = `january|february|march|april|may|june|july|august|september|october|november|december`

// monthFirstClosingDate matches "December 1st"; dayFirstClosingDate matches
// "1 February" and "1st March". Ordinal suffixes are accepted on either form.
var (
	monthFirstClosingDate = regexp.MustCompile(`(?i)(` + closingDateMonths + `)\s+(\d{1,2})(?:st|nd|rd|th)?`)
	dayFirstClosingDate   = regexp.MustCompile(`(?i)(\d{1,2})(?:st|nd|rd|th)?\s+(` + closingDateMonths + `)`)
)

// closingDate reads the day and month from a grant's closing-date sentence.
func closingDate(body *html.Node) (time.Month, int, bool) {
	text := Text(body)

	label := closingDateLabel.FindStringIndex(text)
	if label == nil {
		return 0, 0, false
	}

	segment := text[label[1]:]

	if month, day, ok := matchClosingDate(segment, monthFirstClosingDate, true); ok {
		return month, day, true
	}

	if month, day, ok := matchClosingDate(segment, dayFirstClosingDate, false); ok {
		return month, day, true
	}

	return 0, 0, false
}

// matchClosingDate returns the first candidate in text whose month name is
// known. Candidates with an unknown month are skipped rather than ending the
// search, because the sentence can carry other numbers.
func matchClosingDate(text string, pattern *regexp.Regexp, monthFirst bool) (time.Month, int, bool) {
	for _, match := range pattern.FindAllStringSubmatch(text, -1) {
		monthName, dayName := match[1], match[2]
		if !monthFirst {
			dayName, monthName = monthName, dayName
		}

		month, ok := months[strings.ToLower(monthName)]
		if !ok {
			continue
		}

		day, err := strconv.Atoi(dayName)
		if err != nil {
			continue
		}

		return month, day, true
	}

	return 0, 0, false
}

// resolveYearless picks the next occurrence of a day and month whose calendar
// date is not before now's calendar date.
func resolveYearless(month time.Month, day int, now time.Time) time.Time {
	if beforeCalendarDate(month, day, now) {
		return time.Date(now.Year()+1, month, day, 0, 0, 0, 0, time.UTC)
	}

	return time.Date(now.Year(), month, day, 0, 0, 0, 0, time.UTC)
}

// beforeCalendarDate reports whether month and day fall before now's calendar
// date, comparing date components rather than instants so the result does not
// depend on now's location.
func beforeCalendarDate(month time.Month, day int, now time.Time) bool {
	if month != now.Month() {
		return month < now.Month()
	}

	return day < now.Day()
}

// grantKind identifies one grant by a stable short key. The heading is display
// copy that the provider can reword, so it is matched once here and the key
// drives both the item's identity and its level.
type grantKind string

const (
	grantWorldwide      grantKind = "worldwide"
	grantFachhochschule grantKind = "fachhochschule"
	grantFollowUp       grantKind = "follow-up"
	grantAseaUninet     grantKind = "asea-uninet"
	grantUnknown        grantKind = ""
)

// classifyGrant reads the grant kind out of its heading.
func classifyGrant(name string) grantKind {
	switch {
	case strings.Contains(name, "Fachhochschule"):
		return grantFachhochschule
	case strings.Contains(name, "Follow-Up"):
		return grantFollowUp
	case strings.Contains(name, "ASEA-UNINET"):
		return grantAseaUninet
	case strings.Contains(name, "worldwide"):
		return grantWorldwide
	default:
		return grantUnknown
	}
}

// grantExternalID returns the item identity for a grant. A recognised grant gets
// a short stable key; an unrecognised one falls back to its heading so a grant
// the provider adds is still published rather than silently dropped. The key
// carries no source prefix because the row slug already names the source, and
// doubling it produced slugs like oead-ernst-mach-ernst-mach-worldwide.
func grantExternalID(kind grantKind, name string) string {
	if kind == grantUnknown {
		return Slugify(name)
	}

	return string(kind)
}

// grantLevel maps a grant to the level of the target group the page states for
// it: undergraduates for the Fachhochschule grant, postdocs for the follow-up.
func grantLevel(kind grantKind) models.Level {
	switch kind {
	case grantFachhochschule:
		return models.LevelS1
	case grantFollowUp:
		return models.LevelS3
	default:
		return models.LevelS2
	}
}
