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

// StipendiumHungaricum scrapes the Stipendium Hungaricum application portal.
// The provider moved to a DreamApply portal: the call documents are served as
// PDFs and the application deadline is published as a news post on the front
// page, so the deadline is read from there. Every degree level shares one
// deadline, so each level becomes an item.
type StipendiumHungaricum struct{}

func (StipendiumHungaricum) Key() string { return "stipendium-hungaricum" }

func (StipendiumHungaricum) BaseURL() string {
	return "https://apply.stipendiumhungaricum.hu/"
}

func (a StipendiumHungaricum) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a StipendiumHungaricum) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	deadline, err := deadline(doc)
	if err != nil {
		return nil, err
	}

	labels := callLabels(doc)

	items := make([]Item, 0, len(labels))
	for _, label := range labels {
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

// deadline returns the application deadline from the portal's news feed. The
// feed carries several posts with "deadline" in the title — reminders about
// uploading a medical certificate, for instance — so a title that also names the
// application is preferred, and among those the latest date wins because the
// provider announces extensions rather than repeating the same date. A page with
// no readable deadline is an error: writing a nil deadline would erase a value
// an admin verified.
func deadline(doc *html.Node) (*time.Time, error) {
	var application, any *time.Time

	for _, card := range FindAll(doc, "div", "card") {
		header := First(card, "a", "header")
		if header == nil || !strings.Contains(strings.ToLower(Text(header)), "deadline") {
			continue
		}

		found := writtenDate(Text(header) + " " + Text(First(card, "div", "description")))
		if found == nil {
			continue
		}

		any = latest(any, found)
		if strings.Contains(strings.ToLower(Text(header)), "application") {
			application = latest(application, found)
		}
	}

	if application != nil {
		return application, nil
	}
	if any != nil {
		return any, nil
	}

	return nil, fmt.Errorf("scraper: the Stipendium Hungaricum portal publishes no readable application deadline")
}

// latest returns the later of two dates, treating nil as absent.
func latest(current, candidate *time.Time) *time.Time {
	if current == nil || candidate.After(*current) {
		return candidate
	}

	return current
}

// callLabels returns the programme labels from the portal's "Call for
// Applications" links, split so a combined BA/MA call yields one label per level.
func callLabels(doc *html.Node) []string {
	var labels []string
	seen := map[string]bool{}

	for _, link := range FindAll(doc, "a", "") {
		href, _ := Attr(link, "href")
		if !strings.Contains(href, "/contents/content/") {
			continue
		}

		text := Text(link)
		if !strings.HasPrefix(text, "Call for Applications") {
			continue
		}

		after, found := cutCallLabel(text)
		if !found {
			continue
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

// cutCallLabel drops the "Call for Applications" prefix, tolerating a hyphen or
// an en dash as the separator.
func cutCallLabel(text string) (string, bool) {
	for _, separator := range []string{"-", "–"} {
		if _, after, found := strings.Cut(text, separator); found {
			return strings.TrimSpace(after), true
		}
	}

	return "", false
}

// writtenDatePattern matches a date written as "1 February 2027", the form the
// portal uses in its news posts.
var writtenDatePattern = regexp.MustCompile(`(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})`)

var months = map[string]time.Month{
	"january": time.January, "february": time.February, "march": time.March,
	"april": time.April, "may": time.May, "june": time.June,
	"july": time.July, "august": time.August, "september": time.September,
	"october": time.October, "november": time.November, "december": time.December,
}

// writtenDate parses the first "1 February 2027" style date in text.
func writtenDate(text string) *time.Time {
	match := writtenDatePattern.FindStringSubmatch(strings.ToLower(text))
	if match == nil {
		return nil
	}

	month, ok := months[match[2]]
	if !ok {
		return nil
	}

	day, err := strconv.Atoi(match[1])
	if err != nil {
		return nil
	}

	year, err := strconv.Atoi(match[3])
	if err != nil {
		return nil
	}

	utc := time.Date(year, month, day, 0, 0, 0, 0, time.UTC)

	return &utc
}

// hungarianLevel maps a call label to a level. The match is case-insensitive
// because the portal writes "Doctoral" while the call documents write "DOCTORAL".
func hungarianLevel(label string) models.Level {
	switch upper := strings.ToUpper(label); {
	case strings.Contains(upper, "BA"), strings.Contains(upper, "BSC"):
		return models.LevelS1
	case strings.Contains(upper, "MA"), strings.Contains(upper, "MSC"):
		return models.LevelS2
	case strings.Contains(upper, "DOCTOR"), strings.Contains(upper, "PHD"):
		return models.LevelS3
	default:
		return models.LevelS1
	}
}
