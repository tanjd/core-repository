// Server-side helpers for the HttpOnly session cookie that holds the backend
// JWT. Used only by Next route handlers — page code never sees the token (see
// src/lib/session.ts for the client-side "is someone logged in" signal).

export const SESSION_COOKIE = "bookshelf_session";

// Matches the backend JWT lifetime (24h, internal/handlers/auth.go).
const SESSION_MAX_AGE_SECONDS = 24 * 60 * 60;

/**
 * `secure` follows the request's actual scheme (X-Forwarded-Proto behind
 * Traefik/Cloudflare) rather than NODE_ENV, so a plain-HTTP LAN self-host —
 * where browsers would silently drop a Secure cookie and break login —
 * still works, while HTTPS deployments get Secure.
 */
export function isHttps(headers: Headers, urlProtocol: string): boolean {
  const proto = headers.get("x-forwarded-proto")?.split(",")[0].trim();
  return (proto ?? urlProtocol.replace(":", "")) === "https";
}

export function sessionCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

/**
 * If a backend JSON body is a session issuance ({ token, user }), returns the
 * token and the body re-serialised without it. Otherwise null — e.g. the
 * Telegram link-token response has a `token` but no `user`, and must pass
 * through untouched.
 */
export function extractSession(
  text: string,
): { token: string; body: string } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    typeof (parsed as { token?: unknown }).token !== "string" ||
    typeof (parsed as { user?: unknown }).user !== "object" ||
    (parsed as { user?: unknown }).user === null
  ) {
    return null;
  }
  const { token, ...rest } = parsed as { token: string } & Record<
    string,
    unknown
  >;
  return { token, body: JSON.stringify(rest) };
}
