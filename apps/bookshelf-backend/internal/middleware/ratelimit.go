package middleware

import (
	"fmt"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"

	"github.com/danielgtaylor/huma/v2"
	"golang.org/x/time/rate"
)

// RateLimiter enforces a per-key token-bucket limit in memory. Bookshelf
// runs as a single instance (no shared store across replicas needed), and
// at its scale — a single community, per the models' own comments — the
// set of keys ever seen (registered users, or distinct IPs once a reverse
// proxy sits in front of it) stays small enough that entries are kept for
// the life of the process rather than evicted.
type RateLimiter struct {
	mu       sync.Mutex
	limiters map[string]*rate.Limiter
	r        rate.Limit
	burst    int
}

// NewRateLimiter creates a limiter allowing burst requests immediately per
// key, refilling one token every 1/r.
func NewRateLimiter(r rate.Limit, burst int) *RateLimiter {
	return &RateLimiter{limiters: make(map[string]*rate.Limiter), r: r, burst: burst}
}

// Allow reports whether a request for key is within the limit.
func (rl *RateLimiter) Allow(key string) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()
	l, ok := rl.limiters[key]
	if !ok {
		l = rate.NewLimiter(rl.r, rl.burst)
		rl.limiters[key] = l
	}
	return l.Allow()
}

var trustedProxies atomic.Pointer[[]*net.IPNet]

// SetTrustedProxies configures which direct peers may supply X-Forwarded-For.
// Entries are CIDRs or bare IPs. An empty list (the default) means the header
// is never trusted. Intended to be called once at startup.
func SetTrustedProxies(entries []string) error {
	nets := make([]*net.IPNet, 0, len(entries))
	for _, e := range entries {
		e = strings.TrimSpace(e)
		if e == "" {
			continue
		}
		if !strings.Contains(e, "/") {
			ip := net.ParseIP(e)
			if ip == nil {
				return fmt.Errorf("invalid trusted proxy %q", e)
			}
			bits := 32
			if ip.To4() == nil {
				bits = 128
			}
			e = fmt.Sprintf("%s/%d", e, bits)
		}
		_, n, err := net.ParseCIDR(e)
		if err != nil {
			return fmt.Errorf("invalid trusted proxy %q: %w", e, err)
		}
		nets = append(nets, n)
	}
	trustedProxies.Store(&nets)
	return nil
}

func isTrustedProxy(ip net.IP) bool {
	nets := trustedProxies.Load()
	if nets == nil || ip == nil {
		return false
	}
	for _, n := range *nets {
		if n.Contains(ip) {
			return true
		}
	}
	return false
}

// ClientIP extracts the originating client IP from a request.
//
// X-Forwarded-For is honoured only when the direct peer (RemoteAddr) is in
// the configured trusted-proxy set (SetTrustedProxies / TRUSTED_PROXIES);
// otherwise it is ignored, so a client can't rotate the header to get a
// fresh rate-limit bucket per request. When honoured, the chain is walked
// right to left and the first hop that is not itself a trusted proxy is
// returned — the left-most entries are client-controlled and untrustworthy.
//
// Bookshelf's frontend proxies every API call server-side (see
// apps/bookshelf's src/app/api/[...path]/route.ts), so the direct peer is
// the frontend container. Until that container's network is listed in
// TRUSTED_PROXIES, every request appears to come from one IP and this
// degrades to a single shared bucket — coarser, but not bypassable.
func ClientIP(ctx huma.Context) string {
	host, _, err := net.SplitHostPort(ctx.RemoteAddr())
	if err != nil {
		host = ctx.RemoteAddr()
	}
	if !isTrustedProxy(net.ParseIP(host)) {
		return host
	}
	hops := strings.Split(ctx.Header("X-Forwarded-For"), ",")
	for i := len(hops) - 1; i >= 0; i-- {
		hop := strings.TrimSpace(hops[i])
		ip := net.ParseIP(hop)
		if ip == nil {
			return host // malformed chain: don't trust any of it
		}
		if !isTrustedProxy(ip) {
			return hop
		}
	}
	return host
}

// UserOrIP keys by the authenticated user ID (set by SetAuth, which runs
// ahead of huma's own middleware chain), falling back to ClientIP for the
// rare case this fires with no valid token — accurate regardless of
// whatever sits in front of the app, unlike IP-based keying.
func UserOrIP(ctx huma.Context) string {
	if userID := GetUserID(ctx.Context()); userID != 0 {
		return "user:" + strconv.FormatUint(uint64(userID), 10)
	}
	return "ip:" + ClientIP(ctx)
}

// RateLimit returns huma operation middleware that rejects requests beyond
// rl's limit (keyed by keyFunc) with 429 Too Many Requests.
func RateLimit(api huma.API, rl *RateLimiter, keyFunc func(huma.Context) string) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		if !rl.Allow(keyFunc(ctx)) {
			ctx.SetHeader("Retry-After", "60")
			_ = huma.WriteErr(api, ctx, http.StatusTooManyRequests, "too many requests — please try again later")
			return
		}
		next(ctx)
	}
}
