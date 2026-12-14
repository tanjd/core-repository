/**
 * Builds the app's Content-Security-Policy for one request. `script-src` is
 * nonce-based (+ 'strict-dynamic') so an injected inline <script> can't run —
 * the old 'unsafe-inline' relaxation is gone. Next.js stamps the nonce onto
 * its own inline RSC-payload scripts when it sees it in the request's CSP
 * header (see src/proxy.ts).
 *
 * `style-src` keeps 'unsafe-inline': Tailwind/Radix/sonner inject inline
 * <style> and style="" attributes that a style nonce can't cover, and
 * style injection can't execute script or read the session (HttpOnly cookie).
 */
export function buildCsp(nonce: string, isDev: boolean): string {
  return [
    "default-src 'self'",
    // Cover images are proxied via /_next/image; the hosts are listed for any
    // direct <img>. blob:/data: cover Next/Image blur placeholders.
    "img-src 'self' https://covers.openlibrary.org https://books.google.com data: blob:",
    "style-src 'self' 'unsafe-inline'",
    // 'unsafe-eval' in dev only: React Refresh / debugging tooling.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // All backend calls are same-origin via src/app/api/[...path]/route.ts.
    "connect-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
