package sources

import (
	"context"
	"strings"

	"golang.org/x/net/html"

	"app/models"
)

// TurkiyeBurslari scrapes the Türkiye Scholarships full-time programmes page.
// Each scholarship programme (associate, bachelor's, graduate, art, merit) is
// one item.
type TurkiyeBurslari struct{}

func (TurkiyeBurslari) Key() string { return "turkiye-burslari" }

func (TurkiyeBurslari) BaseURL() string {
	return "https://www.turkiyeburslari.gov.tr/fulltimeprograms"
}

func (a TurkiyeBurslari) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a TurkiyeBurslari) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	benefits := scopeList(doc)
	items := make([]Item, 0)

	for _, title := range FindAll(doc, "h5", "card-title") {
		name := programName(Text(title))
		if name == "" {
			continue
		}

		item := Item{
			ExternalID: Slugify(name),
			Name:       name,
			Provider:   "Türkiye Scholarships",
			Country:    "Türkiye",
			Level:      turkiyeLevel(name),
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        a.BaseURL(),
			Language:   Ptr("English"),
		}

		if benefits != "" {
			item.Benefits = Ptr(benefits)
		}

		items = append(items, item)
	}

	return items, nil
}

func (TurkiyeBurslari) Sanity(items []Item) error { return RequireItems(items) }

// programName keeps the programme heading, dropping a parenthetical subtitle
// and any heading that is not a scholarship programme.
func programName(text string) string {
	before, _, _ := strings.Cut(text, "(")
	name := strings.TrimSpace(before)

	if !strings.Contains(name, "Scholarship Program") {
		return ""
	}

	return name
}

func turkiyeLevel(name string) models.Level {
	switch {
	case strings.Contains(name, "Associate"), strings.Contains(name, "Bachelor"), strings.Contains(name, "Art"):
		return models.LevelS1
	case strings.Contains(name, "Graduate"), strings.Contains(name, "Merit"):
		return models.LevelS2
	default:
		return models.LevelS1
	}
}

// scopeList joins the list that follows the "Scope of the Scholarship"
// heading.
func scopeList(doc *html.Node) string {
	underline := FindByText(doc, "u", "Scope of the Scholarship")
	if underline == nil || underline.Parent == nil {
		return ""
	}

	list := NextElement(underline.Parent, "ul")
	if list == nil {
		return ""
	}

	return JoinTexts(ListItems(list), "; ")
}
