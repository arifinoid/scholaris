package sources

import (
	"context"
	"strings"

	"golang.org/x/net/html"

	"app/models"
)

// StudyInKorea scrapes the Study in Korea GKS page. The Global Korea
// Scholarship is described once for undergraduate and once for graduate
// degrees, so the adapter yields one item per degree level.
type StudyInKorea struct{}

func (StudyInKorea) Key() string { return "study-in-korea" }

func (StudyInKorea) BaseURL() string {
	return "https://www.studyinkorea.go.kr/ko/plan/scholarship.do"
}

func (a StudyInKorea) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a StudyInKorea) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	links := degreeLinks(doc)
	items := make([]Item, 0, len(links))

	for _, link := range links {
		label := Text(link)
		if label == "" {
			continue
		}

		items = append(items, Item{
			ExternalID: Slugify(label),
			Name:       "Global Korea Scholarship – " + label,
			Provider:   "Global Korea Scholarship (NIED)",
			Country:    "South Korea",
			Level:      koreaLevel(label),
			Funding:    models.FundingFully,
			Status:     models.ScholarshipOpen,
			URL:        a.BaseURL(),
			Language:   Ptr("English"),
			Benefits:   Ptr(koreaBenefits(doc)),
		})
	}

	return items, nil
}

func (StudyInKorea) Sanity(items []Item) error { return RequireItems(items) }

// degreeLinks returns the inner-tab links that split the GKS into degree
// levels.
func degreeLinks(doc *html.Node) []*html.Node {
	for _, tab := range FindAll(doc, "div", "inner-tab") {
		links := FindAll(tab, "a", "")
		if len(links) > 0 {
			return links
		}
	}

	return nil
}

func koreaLevel(label string) models.Level {
	switch {
	case strings.HasPrefix(label, "Undergraduate"):
		return models.LevelS1
	case strings.HasPrefix(label, "Graduate"):
		return models.LevelS2
	default:
		return models.LevelS1
	}
}

func koreaBenefits(doc *html.Node) string {
	title := FindByText(doc, "h4", "Scholarship Benefits")
	if title == nil {
		return ""
	}

	intro := NextElement(title, "p")
	if intro == nil {
		return ""
	}

	return Text(intro)
}
