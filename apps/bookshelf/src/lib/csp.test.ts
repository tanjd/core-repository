import { buildCsp } from "./csp";

describe("buildCsp", () => {
  it("uses a nonce for scripts and never allows unsafe-inline scripts", () => {
    const csp = buildCsp("abc123", false);
    const script = csp.split("; ").find((d) => d.startsWith("script-src"))!;
    expect(script).toContain("'nonce-abc123'");
    expect(script).toContain("'strict-dynamic'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
  });

  it("allows unsafe-eval only in dev", () => {
    expect(buildCsp("n", true)).toContain("'unsafe-eval'");
  });

  it("keeps framing, base-uri and object restrictions", () => {
    const csp = buildCsp("n", false);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
  });
});
