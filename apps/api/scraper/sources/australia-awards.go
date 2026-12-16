package sources

import (
	"context"

	"golang.org/x/net/html"

	"app/models"
)

// AustraliaAwards scrapes the DFAT Australia Awards Scholarships page, which
// describes one long-term award for undergraduate and postgraduate study.
type AustraliaAwards struct{}

func (AustraliaAwards) Key() string { return "australia-awards" }

func (AustraliaAwards) BaseURL() string {
	return "https://www.dfat.gov.au/people-to-people/australia-awards/australia-awards-scholarships"
}

func (a AustraliaAwards) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a AustraliaAwards) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	name := Text(First(doc, "h1", "au-header-heading"))
	if name == "" {
		name = Text(First(doc, "h1", ""))
	}

	item := Item{
		ExternalID: "australia-awards-scholarships",
		Name:       name,
		Provider:   "Australian Government Department of Foreign Affairs and Trade",
		Country:    "Australia",
		Level:      models.LevelS1,
		Funding:    models.FundingFully,
		Status:     models.ScholarshipOpen,
		URL:        a.BaseURL(),
		Language:   Ptr("English"),
	}

	if benefits := benefitsAfter(doc, "Benefits"); benefits != "" {
		item.Benefits = Ptr(benefits)
	}

	return []Item{item}, nil
}

func (AustraliaAwards) Sanity(items []Item) error { return RequireItems(items) }

// benefitsAfter finds a heading with the given text and joins the list that
// follows its introductory paragraph.
func benefitsAfter(doc *html.Node, heading string) string {
	title := FindByText(doc, "h3", heading)
	if title == nil {
		return ""
	}

	intro := NextElement(title, "p")
	if intro == nil {
		return ""
	}

	list := NextElement(intro, "ul")
	if list == nil {
		return ""
	}

	return JoinTexts(ListItems(list), "; ")
}
