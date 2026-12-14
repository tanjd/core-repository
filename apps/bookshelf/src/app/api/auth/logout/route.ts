import { type NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  isHttps,
  sessionCookieOptions,
} from "@/lib/session-cookie";

// Clears the HttpOnly session cookie, which page JS can't do itself.
export async function POST(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", {
    ...sessionCookieOptions(isHttps(req.headers, req.nextUrl.protocol)),
    maxAge: 0,
  });
  return res;
}
