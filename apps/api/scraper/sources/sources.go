// Package sources holds the per-source scholarship adapters. Each adapter
// fetches one server-rendered page, parses it into Items, and validates its
// own output.
package sources

import (
	"bytes"
	"context"
	"fmt"
	"strings"
	"time"

	"golang.org/x/net/html"

	"go.laravel.com/date"
	"go.laravel.com/httpclient"

	"app/models"
)

// UserAgent identifies the project to the sites it scrapes.
const UserAgent = "ScholarisBot/1.0 (+https://github.com/arifinoid/scholaris)"

// connectTimeout bounds establishing a TCP connection. The framework default is
// 10s, which is shorter than the ~19.6s two provider hosts were measured taking
// to accept a connection — si.se and aminef.or.id both answered 200 afterwards —
// so every attempt died on the dial and the source was recorded as down.
const connectTimeout = 30 * time.Second

// requestTimeout bounds a whole fetch attempt, connection included. It has to
// clear connectTimeout plus the slow response that follows it.
const requestTimeout = 45 * time.Second

// totalFetchTimeout caps the whole retry chain. Retries multiply the per-attempt
// ceiling, and a host that accepts no connection would otherwise hold a queue
// worker for attempts × requestTimeout before the source is marked down.
const totalFetchTimeout = 120 * time.Second

// Adapter fetches and parses one source page.
type Adapter interface {
	Key() string
	BaseURL() string
	Fetch(ctx context.Context) ([]Item, error)
}

// Parser turns a fetched page into Items. Every adapter implements it so its
// parser can be tested against a saved fixture without the network.
type Parser interface {
	Parse(data []byte) ([]Item, error)
}

// Sanity is optional. An adapter that implements it validates its own parsed
// items and reports a *SanityError when the page clearly changed.
type Sanity interface {
	Sanity(items []Item) error
}

// Item is one normalized scholarship scraped from a source.
type Item struct {
	ExternalID string
	Name       string
	Provider   string
	Country    string
	Level      models.Level
	Funding    models.Funding
	Status     models.ScholarshipStatus
	DeadlineAt *time.Time
	URL        string
	Language   *string
	Benefits   *string
}

// SanityError reports a page that no longer matches what an adapter expects.
type SanityError struct {
	Reason string
}

func (e *SanityError) Error() string { return e.Reason }

// All maps a source's scraper_key to its adapter.
var All = map[string]Adapter{
	StipendiumHungaricum{}.Key(): StipendiumHungaricum{},
	AustraliaAwards{}.Key():      AustraliaAwards{},
	StudyInKorea{}.Key():         StudyInKorea{},
	TurkiyeBurslari{}.Key():      TurkiyeBurslari{},
	SIScholarship{}.Key():        SIScholarship{},
	KAUST{}.Key():                KAUST{},
	ManaakiNewZealand{}.Key():    ManaakiNewZealand{},
	FulbrightIndonesia{}.Key():   FulbrightIndonesia{},
	EiffelExcellence{}.Key():     EiffelExcellence{},
	OeadErnstMach{}.Key():        OeadErnstMach{},
}

// Dated is optional. A page that states a deadline without a year — "1st March"
// — cannot be resolved by Parse, which has no clock, so an adapter for such a
// page also implements Dated and receives the run's reference time.
type Dated interface {
	ParseAt(data []byte, now time.Time) ([]Item, error)
}

// Fetch retrieves the adapter's BaseURL in one request and parses it.
func Fetch(ctx context.Context, a Adapter) ([]Item, error) {
	body, err := fetch(ctx, a.BaseURL())
	if err != nil {
		return nil, err
	}

	parser, ok := a.(Parser)
	if !ok {
		return nil, fmt.Errorf("scraper: adapter %s cannot parse", a.Key())
	}

	if dated, ok := a.(Dated); ok {
		return dated.ParseAt(body, date.Now(ctx))
	}

	return parser.Parse(body)
}

// fetch retrieves url with the project User-Agent, a timeout, and up to two
// retries. A non-2xx status is returned as an error.
func fetch(ctx context.Context, url string) ([]byte, error) {
	return fetchWith(ctx, url, requestTimeout, totalFetchTimeout)
}

// fetchWith retrieves url under an explicit attempt and total budget. The
// budgets are parameters so a test can drive a slow response without waiting on
// the production timeout.
func fetchWith(ctx context.Context, url string, timeout, total time.Duration) ([]byte, error) {
	res, err := httpclient.UserAgent(UserAgent).
		ConnectTimeout(connectTimeout).
		Timeout(timeout).
		TotalTimeout(total).
		Retry(3, 250*time.Millisecond, 500*time.Millisecond).
		EnsureSuccessful().
		Get(ctx, url)
	if err != nil {
		return nil, err
	}

	return res.Body, nil
}

// ParseHTML parses a page into a node tree.
func ParseHTML(data []byte) (*html.Node, error) {
	return html.Parse(bytes.NewReader(data))
}

// Text returns the normalized text content of a node and its descendants.
func Text(n *html.Node) string { return text(n) }

// FindAll returns every descendant matching the tag and, when class is not
// empty, carrying that class.
func FindAll(n *html.Node, tag, class string) []*html.Node {
	return findAll(n, tag, class)
}

// First returns the first descendant matching the tag and class, or nil.
func First(n *html.Node, tag, class string) *html.Node {
	return first(n, tag, class)
}

// Attr returns an attribute's value and whether it was present.
func Attr(n *html.Node, key string) (string, bool) { return attr(n, key) }

// Ptr returns a pointer to a string value.
func Ptr(value string) *string { return &value }

// JoinList joins the text of every node with a separator, skipping empty text.
func JoinList(items []*html.Node, separator string) string {
	parts := make([]string, 0, len(items))
	for _, item := range items {
		if part := Text(item); part != "" {
			parts = append(parts, part)
		}
	}

	return strings.Join(parts, separator)
}

// Walk visits every descendant, calling visit, and stops when visit returns
// false.
func Walk(n *html.Node, visit func(*html.Node) bool) {
	if n == nil || !visit(n) {
		return
	}

	for child := n.FirstChild; child != nil; child = child.NextSibling {
		Walk(child, visit)
	}
}

func text(n *html.Node) string {
	if n == nil {
		return ""
	}

	var b strings.Builder

	var walk func(*html.Node)
	walk = func(node *html.Node) {
		if node.Type == html.TextNode {
			b.WriteString(node.Data)
		}
		for child := node.FirstChild; child != nil; child = child.NextSibling {
			walk(child)
		}
	}

	walk(n)

	return normalizeSpace(b.String())
}

func normalizeSpace(value string) string {
	value = strings.ReplaceAll(value, " ", " ")

	return strings.Join(strings.Fields(value), " ")
}

func findAll(n *html.Node, tag, class string) []*html.Node {
	var matches []*html.Node

	var walk func(*html.Node)
	walk = func(node *html.Node) {
		if node.Type == html.ElementNode && strings.EqualFold(node.Data, tag) {
			if class == "" || hasClass(node, class) {
				matches = append(matches, node)
			}
		}

		for child := node.FirstChild; child != nil; child = child.NextSibling {
			walk(child)
		}
	}

	walk(n)

	return matches
}

func first(n *html.Node, tag, class string) *html.Node {
	if n == nil {
		return nil
	}

	if n.Type == html.ElementNode && strings.EqualFold(n.Data, tag) {
		if class == "" || hasClass(n, class) {
			return n
		}
	}

	for child := n.FirstChild; child != nil; child = child.NextSibling {
		if match := first(child, tag, class); match != nil {
			return match
		}
	}

	return nil
}

func hasClass(n *html.Node, class string) bool {
	value, ok := attr(n, "class")
	if !ok {
		return false
	}

	for _, candidate := range strings.Fields(value) {
		if candidate == class {
			return true
		}
	}

	return false
}

func attr(n *html.Node, key string) (string, bool) {
	for _, a := range n.Attr {
		if strings.EqualFold(a.Key, key) {
			return a.Val, true
		}
	}

	return "", false
}

// FindByText returns the first descendant element of the given tag whose
// normalized text equals text, or nil.
func FindByText(n *html.Node, tag, text string) *html.Node {
	if n == nil {
		return nil
	}

	if n.Type == html.ElementNode && strings.EqualFold(n.Data, tag) && Text(n) == text {
		return n
	}

	for child := n.FirstChild; child != nil; child = child.NextSibling {
		if match := FindByText(child, tag, text); match != nil {
			return match
		}
	}

	return nil
}

// NextElement returns the closest following sibling element with the given
// tag, or nil.
func NextElement(n *html.Node, tag string) *html.Node {
	for sibling := n.NextSibling; sibling != nil; sibling = sibling.NextSibling {
		if sibling.Type == html.ElementNode && strings.EqualFold(sibling.Data, tag) {
			return sibling
		}
	}

	return nil
}

// ListItems returns the normalized text of every li descendant of a list.
func ListItems(n *html.Node) []string {
	if n == nil {
		return nil
	}

	items := FindAll(n, "li", "")
	values := make([]string, 0, len(items))
	for _, item := range items {
		if value := Text(item); value != "" {
			values = append(values, value)
		}
	}

	return values
}

// JoinTexts joins values with a separator.
func JoinTexts(values []string, separator string) string {
	return strings.Join(values, separator)
}

// Slugify turns a value into a lowercase slug of letters, digits, and dashes.
func Slugify(value string) string {
	var b strings.Builder

	for _, r := range strings.ToLower(value) {
		switch {
		case r >= 'a' && r <= 'z', r >= '0' && r <= '9':
			b.WriteRune(r)
		default:
			b.WriteRune('-')
		}
	}

	return strings.Trim(b.String(), "-")
}
