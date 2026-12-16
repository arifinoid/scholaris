package sources

import (
	"fmt"
	"strings"
)

// RequireItems is the shared sanity check every adapter runs on its own parsed
// items: a page that yields nothing, or items without a name or country, is
// treated as a page that changed.
func RequireItems(items []Item) error {
	if len(items) == 0 {
		return &SanityError{Reason: "no items were parsed"}
	}

	for i, item := range items {
		if strings.TrimSpace(item.Name) == "" {
			return &SanityError{Reason: fmt.Sprintf("item %d has no name", i)}
		}
		if strings.TrimSpace(item.Country) == "" {
			return &SanityError{Reason: fmt.Sprintf("item %d (%q) has no country", i, item.Name)}
		}
	}

	return nil
}
