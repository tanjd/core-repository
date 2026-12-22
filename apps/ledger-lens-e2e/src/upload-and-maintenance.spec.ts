import { test, expect } from "@playwright/test";

test("upload history lists the seeded files and the backup downloads", async ({
  page,
}) => {
  await page.goto("/history");
  // Logged twice by design: once for the API upload, once when the file watcher sees the saved CSV.
  await expect(page.getByText("U0000001_2025_2025.csv").first()).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download DB backup" }).click();
  expect((await download).suggestedFilename()).toMatch(/^ledger-lens-.*\.db$/);
});

test("re-ingest rebuilds from the CSVs on disk", async ({ page }) => {
  await page.goto("/history");
  await page.getByRole("button", { name: "Re-ingest all CSVs" }).click();
  await expect(page.getByRole("status")).toContainText("Re-ingested");
});
