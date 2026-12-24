package sources

import (
	"context"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"app/models"
)

// KAUST scrapes the KAUST admission timelines page. Each intake section carries
// one admissions table; every row whose activity is an application deadline
// becomes an item named after its round and the intake in the section heading.
type KAUST struct{}

func (KAUST) Key() string { return "kaust" }

func (KAUST) BaseURL() string {
	return "https://admissions.kaust.edu.sa/how-to-apply/admission-timelines"
}

func (a KAUST) Fetch(ctx context.Context) ([]Item, error) {
	return Fetch(ctx, a)
}

func (a KAUST) Parse(data []byte) ([]Item, error) {
	doc, err := ParseHTML(data)
	if err != nil {
		return nil, err
	}

	items := make([]Item, 0)

	for _, container := range FindAll(doc, "div", "admissions-container") {
		intake := intakeName(Text(First(container, "h2", "")))

		table := First(container, "table", "")
		if table == nil {
			continue
		}

		for _, row := range FindAll(table, "tr", "") {
			cells := FindAll(row, "td", "admissions-table__cell")
			if len(cells) < 2 {
				continue
			}

			label := Text(cells[0])
			if !strings.HasSuffix(strings.ToLower(label), "application deadline") {
				continue
			}

			deadline := writtenDate(Text(cells[1]))
			if deadline == nil {
				return nil, fmt.Errorf("scraper: the KAUST %q row publishes no readable application deadline", label)
			}

			round := roundNumber(label)
			if round == "" {
				round = strconv.Itoa(len(items) + 1)
			}

			items = append(items, Item{
				ExternalID: "kaust-round-" + round,
				Name:       kaustName(round, intake),
				Provider:   "King Abdullah University of Science and Technology (KAUST)",
				Country:    "Saudi Arabia",
				Level:      models.LevelS2,
				Funding:    models.FundingFully,
				Status:     models.ScholarshipOpen,
				DeadlineAt: deadline,
				URL:        a.BaseURL(),
				Language:   Ptr("English"),
			})
		}
	}

	if len(items) == 0 {
		return nil, fmt.Errorf("scraper: the KAUST admissions page publishes no readable application deadline")
	}

	return items, nil
}

func (KAUST) Sanity(items []Item) error { return RequireItems(items) }

// intakeName shortens a section heading such as "Spring 2027 Admission" to the
// intake name "Spring 2027".
func intakeName(heading string) string {
	heading = strings.TrimSpace(heading)

	return strings.TrimSpace(strings.TrimSuffix(heading, "Admission"))
}

var roundPattern = regexp.MustCompile(`(?i)\bround\s+(\d+)`)

// roundNumber returns the number in a label such as "Round 1 application
// deadline".
func roundNumber(label string) string {
	match := roundPattern.FindStringSubmatch(label)
	if match == nil {
		return ""
	}

	return match[1]
}

// kaustName builds an item name that distinguishes the rounds and ties each to
// its intake.
func kaustName(round, intake string) string {
	name := "KAUST Fellowship – Round " + round
	if intake != "" {
		name += " (" + intake + ")"
	}

	return name
}
