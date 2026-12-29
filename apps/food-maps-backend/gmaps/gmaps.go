// Package gmaps reads publicly shared Google Maps lists.
//
// It calls the undocumented entitylist/getlist endpoint that the list page uses
// to render itself, so Google can change it without notice. Anything that does
// not look as expected is an error: a partial list is never returned.
//
// Ported from https://github.com/bexelbie/gmaps-list-export (MIT), a fork of
// ForceGT/gmaps-list-export.
package gmaps

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const (
	// pageSize is the most entries one call returns; paging is not supported.
	pageSize     = 500
	maxBodyBytes = 10 << 20
	// A modern browser user agent makes the short-link redirector serve a
	// JavaScript page instead of a redirect, so send a bare one there.
	linkUserAgent = "Mozilla/5.0"
	apiUserAgent  = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)

var (
	// ErrInvalidLink means the input is not a link to a Google Maps list.
	ErrInvalidLink = errors.New("not a Google Maps list link")
	// ErrUnexpectedResponse means Google's response could not be understood.
	ErrUnexpectedResponse = errors.New("unexpected response from Google Maps (is the list shared by link?)")
	// ErrListTooLarge means the list may be truncated.
	ErrListTooLarge = errors.New("lists of 500 or more places are not supported")

	listIDPatterns = []*regexp.Regexp{
		regexp.MustCompile(`!2s(-?[\w-]+)`),
		regexp.MustCompile(`/placelists/list/(-?[\w-]+)`),
	}
	tokenPattern = regexp.MustCompile(`(?:token%3D|[?&]token=)([\w-]+)`)
)

// Place is one entry of a list.
type Place struct {
	Name    string
	Address string
	Lat     float64
	Lng     float64
	// CID is Google's feature ID as "0x…:0x…", the form used in Maps URLs.
	CID string
}

// URL returns a Google Maps link to the place.
func (p Place) URL() string {
	return "https://www.google.com/maps/place/" + url.QueryEscape(p.Name) + "/data=!4m2!3m1!1s" + p.CID
}

// List is a shared Google Maps list.
type List struct {
	ID     string
	Title  string
	Places []Place
}

// Client fetches shared lists.
type Client struct {
	transport http.RoundTripper
}

// NewClient returns a client. A nil transport means http.DefaultTransport.
func NewClient(transport http.RoundTripper) *Client {
	return &Client{transport: transport}
}

// allowed limits requests to Google Maps, so that a pasted link cannot make the
// server call other hosts.
func allowed(u *url.URL) bool {
	if u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return false
	}
	switch u.Hostname() {
	case "maps.app.goo.gl", "www.google.com", "maps.google.com", "google.com":
		return true
	case "goo.gl":
		return strings.HasPrefix(u.Path, "/maps/")
	}
	return false
}

// Fetch returns the list behind a short or long share link.
func (c *Client) Fetch(ctx context.Context, link string) (*List, error) {
	parsed, err := url.Parse(strings.TrimSpace(link))
	if err != nil || !allowed(parsed) {
		return nil, ErrInvalidLink
	}

	jar, err := cookiejar.New(nil)
	if err != nil {
		return nil, fmt.Errorf("creating cookie jar: %w", err)
	}
	client := &http.Client{
		Transport: c.transport,
		Jar:       jar,
		Timeout:   20 * time.Second,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 10 || !allowed(req.URL) {
				return ErrInvalidLink
			}
			return nil
		},
	}

	finalURL, _, err := get(ctx, client, parsed.String(), linkUserAgent)
	if err != nil {
		return nil, err
	}
	listID := firstMatch(finalURL, listIDPatterns...)
	if listID == "" {
		return nil, ErrInvalidLink
	}

	pageURL := "https://www.google.com/maps/placelists/list/" + listID
	if token := firstMatch(finalURL, tokenPattern); token != "" {
		pageURL += "?token=" + token
	}
	// !1s is a session ID that is not validated; !4i is the page size.
	pb := "!2e2!3e2!4i" + strconv.Itoa(pageSize) + "!6m3!1sfoodmaps!15i204459!28e2!13s" +
		url.QueryEscape(pageURL) + "!16b1"
	_, body, err := get(ctx, client,
		"https://www.google.com/maps/preview/entitylist/getlist?authuser=0&hl=en&pb="+pb, apiUserAgent)
	if err != nil {
		return nil, err
	}

	list, err := parse(body)
	if err != nil {
		return nil, err
	}
	list.ID = listID
	return list, nil
}

func get(ctx context.Context, client *http.Client, target, userAgent string) (string, []byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return "", nil, fmt.Errorf("building request: %w", err)
	}
	req.Header.Set("User-Agent", userAgent)

	res, err := client.Do(req)
	if err != nil {
		return "", nil, fmt.Errorf("requesting Google Maps: %w", err)
	}
	defer func() { _ = res.Body.Close() }()

	if res.StatusCode != http.StatusOK {
		return "", nil, fmt.Errorf("%w: status %d", ErrUnexpectedResponse, res.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, maxBodyBytes))
	if err != nil {
		return "", nil, fmt.Errorf("reading response: %w", err)
	}
	return res.Request.URL.String(), body, nil
}

func firstMatch(s string, patterns ...*regexp.Regexp) string {
	for _, p := range patterns {
		if m := p.FindStringSubmatch(s); m != nil {
			return m[1]
		}
	}
	return ""
}

// The response is nested arrays read by position.
func at(v any, path ...int) any {
	for _, i := range path {
		arr, ok := v.([]any)
		if !ok || i >= len(arr) {
			return nil
		}
		v = arr[i]
	}
	return v
}

func parse(body []byte) (*List, error) {
	var data any
	if err := json.Unmarshal([]byte(strings.TrimPrefix(string(body), ")]}'")), &data); err != nil {
		return nil, ErrUnexpectedResponse
	}

	title, _ := at(data, 0, 4).(string)
	entries, ok := at(data, 0, 8).([]any)
	if !ok {
		return nil, ErrUnexpectedResponse
	}
	if len(entries) >= pageSize {
		return nil, ErrListTooLarge
	}

	list := &List{Title: title, Places: make([]Place, 0, len(entries))}
	for _, entry := range entries {
		place, err := parsePlace(entry)
		if err != nil {
			return nil, err
		}
		list.Places = append(list.Places, place)
	}
	return list, nil
}

func parsePlace(entry any) (Place, error) {
	name, _ := at(entry, 2).(string)
	address, _ := at(entry, 1, 4).(string)
	lat, latOK := at(entry, 1, 5, 2).(float64)
	lng, lngOK := at(entry, 1, 5, 3).(float64)
	high, highOK := hexID(at(entry, 1, 6, 0))
	low, lowOK := hexID(at(entry, 1, 6, 1))

	if name == "" || !latOK || !lngOK || math.Abs(lat) > 90 || math.Abs(lng) > 180 || !highOK || !lowOK {
		return Place{}, ErrUnexpectedResponse
	}
	return Place{Name: name, Address: address, Lat: lat, Lng: lng, CID: high + ":" + low}, nil
}

// hexID converts a signed decimal string to the unsigned hex used in Maps URLs.
func hexID(v any) (string, bool) {
	s, ok := v.(string)
	if !ok {
		return "", false
	}
	n, err := strconv.ParseInt(s, 10, 64)
	if err != nil {
		return "", false
	}
	return "0x" + strconv.FormatUint(uint64(n), 16), true //nolint:gosec // reinterpreting the sign bit is intended
}
