import { extractSession, isHttps } from "./session-cookie";

describe("extractSession", () => {
  it("moves token out of a { token, user } body", () => {
    const out = extractSession(
      JSON.stringify({ token: "jwt", user: { id: 1 } }),
    );
    expect(out?.token).toBe("jwt");
    expect(JSON.parse(out!.body)).toEqual({ user: { id: 1 } });
  });

  it("keeps sibling fields such as registration status", () => {
    const out = extractSession(
      JSON.stringify({ status: "complete", token: "jwt", user: { id: 1 } }),
    );
    expect(JSON.parse(out!.body)).toEqual({
      status: "complete",
      user: { id: 1 },
    });
  });

  it("ignores bodies without a user (e.g. telegram link-token)", () => {
    expect(
      extractSession(JSON.stringify({ token: "t", bot_username: "bot" })),
    ).toBeNull();
  });

  it("ignores pending_approval results with no token", () => {
    expect(
      extractSession(JSON.stringify({ status: "pending_approval", user: {} })),
    ).toBeNull();
  });

  it("ignores non-JSON and non-object bodies", () => {
    expect(extractSession("nope")).toBeNull();
    expect(extractSession("[1]")).toBeNull();
    expect(extractSession("null")).toBeNull();
  });
});

describe("isHttps", () => {
  it("prefers X-Forwarded-Proto", () => {
    expect(
      isHttps(new Headers({ "x-forwarded-proto": "https" }), "http:"),
    ).toBe(true);
    expect(
      isHttps(new Headers({ "x-forwarded-proto": "http, https" }), "https:"),
    ).toBe(false);
  });
  it("falls back to the URL scheme", () => {
    expect(isHttps(new Headers(), "https:")).toBe(true);
    expect(isHttps(new Headers(), "http:")).toBe(false);
  });
});

describe("isHttps", () => {
  it("prefers X-Forwarded-Proto", () => {
    expect(
      isHttps(new Headers({ "x-forwarded-proto": "https" }), "http:"),
    ).toBe(true);
    expect(
      isHttps(new Headers({ "x-forwarded-proto": "http" }), "https:"),
    ).toBe(false);
  });
  it("falls back to the URL scheme", () => {
    expect(isHttps(new Headers(), "https:")).toBe(true);
    expect(isHttps(new Headers(), "http:")).toBe(false);
  });
});
