import { test, expect } from "@playwright/test";
import { E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD } from "./test-users";
import { expectSignedIn, login } from "./auth-helpers";

// Login→catalog is currently the only core path with e2e coverage; other
// core flows (book request/loan, wishlist fulfillment, admin approval) have
// none — see apps/bookshelf-e2e/CLAUDE.md for the plan to close that gap.
test("login page renders the sign-in form", async ({ page }) => {
  await page.goto("/login");

  await expect(
    page.getByText("Enter your email and password to access Bookshelf"),
  ).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("successful login redirects to the catalog and persists the session", async ({
  page,
}) => {
  await login(page, E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD);

  await expectSignedIn(page);
});

test("pages are served with a nonce-based CSP (no unsafe-inline scripts)", async ({
  page,
}) => {
  const response = await page.goto("/login");
  const csp = response?.headers()["content-security-policy"] ?? "";
  const script = csp.split("; ").find((d) => d.startsWith("script-src")) ?? "";
  expect(script).toMatch(/'nonce-[^']+'/);
  expect(script).not.toContain("'unsafe-inline'");
  // Hydration succeeded under that policy: the form is interactive.
  await page.getByLabel("Email").fill("csp@example.com");
  await expect(page.getByLabel("Email")).toHaveValue("csp@example.com");
});
