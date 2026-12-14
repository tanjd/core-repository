package services

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestIsCoverURLAllowed(t *testing.T) {
	tests := []struct {
		name string
		url  string
		want bool
	}{
		{"open library", "https://covers.openlibrary.org/b/id/1-L.jpg", true},
		{"google books", "https://books.google.com/books/content?id=1", true},
		{"google books usercontent", "https://books.googleusercontent.com/books/content?id=1", true},
		{"readmill", "https://cover.books.readmill.com/1.jpg", true},
		{"hardcover", "https://assets.hardcover.app/editions/1/cover.jpg", true},
		{"hardcover subdomain", "https://cdn.assets.hardcover.app/1.jpg", true},
		{"untrusted host", "https://evil.example.com/cover.jpg", false},
		{"untrusted host resembling an allowed one", "https://notassets.hardcover.app/1.jpg", false},
		{"non-http scheme", "file:///etc/passwd", false},
		{"invalid url", "://bad", false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := IsCoverURLAllowed(tt.url); got != tt.want {
				t.Errorf("IsCoverURLAllowed(%q) = %v, want %v", tt.url, got, tt.want)
			}
		})
	}
}

func TestValidateCoverURL(t *testing.T) {
	assert.NoError(t, ValidateCoverURL(""))
	assert.NoError(t, ValidateCoverURL("https://covers.openlibrary.org/b/id/1-L.jpg"))
	assert.NoError(t, ValidateCoverURL("/api/covers/0123456789abcdef.webp"))
	for _, bad := range []string{
		"/api/covers/../bookshelf.db",
		"/api/covers/0123456789abcdef.jpg/../x",
		"/api/covers/0123456789ABCDEF.jpg",
		"/etc/passwd",
		"//evil.example.com/x.jpg",
	} {
		assert.ErrorIs(t, ValidateCoverURL(bad), ErrInvalidCoverURL, bad)
	}
}

func TestDownloadCover_RejectsMalformedLocalPath(t *testing.T) {
	_, err := DownloadCover(context.Background(), "/api/covers/../bookshelf.db", t.TempDir())
	require.ErrorIs(t, err, ErrInvalidCoverURL)

	got, err := DownloadCover(context.Background(), "/api/covers/0123456789abcdef.jpg", t.TempDir())
	require.NoError(t, err)
	assert.Equal(t, "/api/covers/0123456789abcdef.jpg", got)
}

func TestCoverClient_RefusesRedirectToDisallowedHost(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Error("redirect target must never be contacted")
	}))
	defer target.Close()
	redirector := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, target.URL, http.StatusFound)
	}))
	defer redirector.Close()

	req, err := http.NewRequestWithContext(context.Background(), http.MethodGet, redirector.URL, nil)
	require.NoError(t, err)
	resp, err := newCoverClient(2 * time.Second).Do(req)
	if resp != nil {
		_ = resp.Body.Close()
	}
	require.Error(t, err)
	assert.Contains(t, err.Error(), "disallowed host")
}
