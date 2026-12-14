import { type NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  extractSession,
  isHttps,
  sessionCookieOptions,
} from "@/lib/session-cookie";

// Read at module load time (server startup) — picks up the runtime BACKEND_URL env var.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF guard for cookie-authenticated, state-changing requests. SameSite=Lax
 * already blocks cross-site POST/PATCH/DELETE; this additionally rejects any
 * request whose Origin header names a different host than the one it was
 * served from. Requests with no Origin (non-browser clients) pass.
 */
function isCrossOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

async function proxy(
  req: NextRequest,
  segments: string[],
): Promise<NextResponse> {
  const { search } = new URL(req.url);
  const target = `${BACKEND_URL}/${segments.join("/")}${search}`;

  const headers = new Headers(req.headers);
  headers.delete("host"); // don't forward the frontend's host header
  headers.delete("cookie"); // the backend never needs the browser's cookies

  // The JWT lives in an HttpOnly cookie so page JS (and therefore XSS) can
  // never read it; attach it as a Bearer token here. An explicit
  // Authorization header from a non-browser client still wins.
  const session = req.cookies.get(SESSION_COOKIE)?.value;
  if (session && !headers.has("authorization")) {
    if (!SAFE_METHODS.has(req.method) && isCrossOrigin(req)) {
      return NextResponse.json(
        { detail: "cross-origin request blocked" },
        { status: 403 },
      );
    }
    headers.set("authorization", `Bearer ${session}`);
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const upstream = await fetch(target, {
    method: req.method,
    headers,
    body: hasBody ? req.body : undefined,
    // needed by Node.js fetch for streaming request bodies (e.g. file uploads)
    ...(hasBody && { duplex: "half" }),
  } as RequestInit);

  const resHeaders = new Headers();
  const ct = upstream.headers.get("content-type");
  if (ct) resHeaders.set("content-type", ct);
  for (const name of ["content-disposition", "retry-after"]) {
    const v = upstream.headers.get(name);
    if (v) resHeaders.set(name, v);
  }
  // Every /api/* response is dynamic and often per-user (auth-scoped) — make
  // sure no intermediary (Cloudflare, a corporate proxy, the browser's own
  // HTTP cache) ever caches it, regardless of upstream/edge cache config.
  resHeaders.set("cache-control", "no-store");

  // A successful response carrying {token, user} is a session issuance
  // (login, setup, registration, ...). Move the token into the HttpOnly
  // cookie and strip it from the body so it never reaches page JS.
  if (upstream.ok && ct?.includes("application/json")) {
    const text = await upstream.text();
    const issued = extractSession(text);
    if (issued) {
      const res = new NextResponse(issued.body, {
        status: upstream.status,
        headers: resHeaders,
      });
      res.cookies.set(
        SESSION_COOKIE,
        issued.token,
        sessionCookieOptions(isHttps(req.headers, req.nextUrl.protocol)),
      );
      return res;
    }
    return new NextResponse(text, {
      status: upstream.status,
      headers: resHeaders,
    });
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: resHeaders,
  });
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  return proxy(req, (await params).path);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  return proxy(req, (await params).path);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  return proxy(req, (await params).path);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  return proxy(req, (await params).path);
}
