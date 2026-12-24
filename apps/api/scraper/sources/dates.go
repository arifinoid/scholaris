package sources

import (
	"regexp"
	"strconv"
	"strings"
	"time"
)

// months maps an English month name to its number. Several provider pages write
// their deadlines in prose rather than in a machine-readable attribute, so every
// adapter that reads one goes through here.
var months = map[string]time.Month{
	"january": time.January, "february": time.February, "march": time.March,
	"april": time.April, "may": time.May, "june": time.June,
	"july": time.July, "august": time.August, "september": time.September,
	"october": time.October, "november": time.November, "december": time.December,
}

// writtenDatePattern matches a date written as "1 February 2027", the form
// provider pages use in prose.
var writtenDatePattern = regexp.MustCompile(`(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})`)

// writtenDate parses the first "1 February 2027" style date in text, or nil when
// the text carries no readable date.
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
