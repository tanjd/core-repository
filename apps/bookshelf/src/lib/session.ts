// Client-side session signal. The JWT itself lives in an HttpOnly cookie set
// by the Next API proxy (src/app/api/[...path]/route.ts) and is unreadable
// from JS by design. What page code can see is the non-secret `bookshelf_user`
// profile written at login — its presence means "a session was established
// in this browser". A stale/expired cookie surfaces as a 401 from the API,
// not here.

const USER_KEY = "bookshelf_user";

export function hasSession(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(USER_KEY) !== null;
}

export function saveSession(user: unknown): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

/** Clears the client profile and the server-side cookie. */
export async function clearSession(): Promise<void> {
  localStorage.removeItem(USER_KEY);
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    // Offline: the cookie expires on its own after 24h.
  }
}
