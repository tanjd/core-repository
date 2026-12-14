package services

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/rs/zerolog"
)

// coverMaxBytes is the maximum size accepted for a downloaded cover image (10 MiB).
const coverMaxBytes = 10 << 20

// allowedCoverHosts is the set of trusted external image hosts.
// Only URLs whose host matches one of these suffixes are fetched server-side,
// preventing SSRF attacks from externally-sourced cover_url values (whether
// user-submitted or returned by a metadata lookup). Must stay in sync with
// apps/bookshelf/next.config.ts's images.remotePatterns — adding a metadata
// provider's cover CDN to one but not the other lets a cover render in
// search (frontend fetches it directly) while cover-backfill silently
// rejects and never persists it (this is exactly how assets.hardcover.app
// was missed when Hardcover was added in #115).
var allowedCoverHosts = []string{
	"covers.openlibrary.org",
	"books.google.com",
	"books.googleusercontent.com",
	"cover.books.readmill.com",
	"assets.hardcover.app",
}

// IsCoverURLAllowed reports whether the given URL is safe to fetch.
func IsCoverURLAllowed(rawURL string) bool {
	u, err := url.Parse(rawURL)
	if err != nil {
		return false
	}
	if u.Scheme != "https" && u.Scheme != "http" {
		return false
	}
	host := strings.ToLower(u.Hostname())
	for _, allowed := range allowedCoverHosts {
		if host == allowed || strings.HasSuffix(host, "."+allowed) {
			return true
		}
	}
	return false
}

// localCoverRE matches the only local cover paths this app ever mints:
// "/api/covers/" + 16 hex chars (8 bytes of SHA-256) + a known image extension.
var localCoverRE = regexp.MustCompile(`^/api/covers/[0-9a-f]{16}\.(jpg|png|webp)$`)

// IsLocalCoverPath reports whether p is a well-formed local cover path.
func IsLocalCoverPath(p string) bool { return localCoverRE.MatchString(p) }

// LocalCoverFilename returns the bare filename of a well-formed local cover
// path, or "" if p is anything else (traversal attempts, nested paths, etc.).
func LocalCoverFilename(p string) string {
	if !IsLocalCoverPath(p) {
		return ""
	}
	return strings.TrimPrefix(p, "/api/covers/")
}

// ErrInvalidCoverURL is returned for a cover URL that is neither a
// well-formed local cover path nor an http(s) URL.
var ErrInvalidCoverURL = errors.New("invalid cover URL")

// ValidateCoverURL rejects user-supplied cover URLs that start with "/" but
// aren't a well-formed local cover path (e.g. "/api/covers/../bookshelf.db").
// External URLs are accepted here — their host is checked at fetch time.
func ValidateCoverURL(raw string) error {
	if strings.HasPrefix(raw, "/") && !IsLocalCoverPath(raw) {
		return ErrInvalidCoverURL
	}
	return nil
}

// newCoverClient returns an HTTP client whose redirects are re-checked
// against the host allowlist, so an allow-listed host can't bounce the
// fetch to an arbitrary one.
func newCoverClient(timeout time.Duration) *http.Client {
	return &http.Client{Timeout: timeout, CheckRedirect: coverRedirectPolicy(IsCoverURLAllowed)}
}

// coverRedirectPolicy limits hops and re-checks each against allow.
func coverRedirectPolicy(allow func(string) bool) func(*http.Request, []*http.Request) error {
	return func(req *http.Request, via []*http.Request) error {
		if len(via) >= 3 {
			return errors.New("too many redirects")
		}
		if !allow(req.URL.String()) {
			return fmt.Errorf("redirect to disallowed host %q", req.URL.Hostname())
		}
		return nil
	}
}

// DownloadCover fetches an external image URL and saves it to destDir.
// Returns the proxy-accessible path (/api/covers/<filename>) on success.
// Returns ("", nil) if externalURL is empty or already a local path (skip).
// On failure, returns ("", err); callers should log and keep the original URL.
func DownloadCover(ctx context.Context, externalURL, destDir string) (string, error) {
	if externalURL == "" {
		return "", nil
	}
	// Already a local/proxy path — nothing to download, but only a
	// well-formed one is accepted (see ValidateCoverURL).
	if strings.HasPrefix(externalURL, "/") {
		if err := ValidateCoverURL(externalURL); err != nil {
			return "", err
		}
		return externalURL, nil
	}

	if !IsCoverURLAllowed(externalURL) {
		return "", fmt.Errorf("cover URL host not in allowlist: %s", externalURL)
	}

	// Deterministic filename: first 8 bytes of SHA-256(url) as hex.
	sum := sha256.Sum256([]byte(externalURL))
	baseName := fmt.Sprintf("%x", sum[:8])

	client := newCoverClient(10 * time.Second)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, externalURL, nil)
	if err != nil {
		return "", err
	}
	resp, err := client.Do(req) //nolint:gosec
	if err != nil {
		return "", err
	}
	defer resp.Body.Close() //nolint:errcheck

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("cover fetch returned %d", resp.StatusCode)
	}

	ct := resp.Header.Get("Content-Type")
	if !strings.HasPrefix(ct, "image/") {
		return "", fmt.Errorf("unexpected content-type %q", ct)
	}

	ext := ".jpg"
	if strings.Contains(ct, "png") {
		ext = ".png"
	} else if strings.Contains(ct, "webp") {
		ext = ".webp"
	}

	filename := baseName + ext
	destPath := filepath.Join(destDir, filename)

	// Already cached — skip re-download.
	if _, err := os.Stat(destPath); err == nil {
		return "/api/covers/" + filename, nil
	}

	f, err := os.Create(destPath) //nolint:gosec
	if err != nil {
		return "", err
	}
	defer f.Close() //nolint:errcheck

	if _, err := io.Copy(f, io.LimitReader(resp.Body, coverMaxBytes)); err != nil {
		_ = os.Remove(destPath) // clean up partial file
		return "", err
	}

	zerolog.Ctx(ctx).Info().Str("filename", filename).Msg("cover cached")
	return "/api/covers/" + filename, nil
}
