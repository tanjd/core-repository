import { test, expect } from "@playwright/test";

test("has title", async ({ page }) => {
  await page.goto("/");

  // Expect h1 to contain a substring.
  expect(await page.locator("h1").innerText()).toContain("My Food Maps");
});

test("offers list import by link", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add a list" }).click();

  await expect(page.getByLabel("Google Maps list link")).toBeVisible();
});
