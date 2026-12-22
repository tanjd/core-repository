import { test, expect } from "@playwright/test";

test("risk page shows concentration for the latest year", async ({ page }) => {
  await page.goto("/risk");
  await expect(
    page.getByRole("heading", { name: /Risk & concentration/ }),
  ).toBeVisible();
  await expect(page.getByText("Largest position")).toBeVisible();
  await expect(page.getByText("Effective positions")).toBeVisible();
});
