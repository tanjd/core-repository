import { type NextRequest, NextResponse } from "next/server";

// Read at module load time (server startup) — picks up the runtime BACKEND_URL env var.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";
// Optional shared secret for the backend (its LEDGER_API_TOKEN). Added server-side here so it
// never reaches the browser.
const API_TOKEN = process.env.LEDGER_API_TOKEN ?? "";

async function proxy(
  req: NextRequest,
  segments: string[],
): Promise<NextResponse> {
  const { search } = new URL(req.url);
  const target = `${BACKEND_URL}/api/${segments.join("/")}${search}`;

  const headers = new Headers(req.headers);
  headers.delete("host"); // don't forward the frontend's host header
  headers.delete("authorization"); // never let a browser-supplied token through
  if (API_TOKEN) headers.set("authorization", `Bearer ${API_TOKEN}`);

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
  const cd = upstream.headers.get("content-disposition");
  if (cd) resHeaders.set("content-disposition", cd); // DB backup download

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
