import { test, expect } from "@playwright/test";

test("realized gains are matched across statements, reconcile with IBKR, and never blend brokers", async ({
  page,
}) => {
  await page.goto("/tax");
  await page.getByRole("button", { name: "All years" }).click();

  const ibkr = page.getByRole("region", { name: "IBKR realized gains" });
  // Bought in the 2024 statement, sold in 2025: only matchable across files.
  await expect(ibkr.getByText("$243.80").first()).toBeVisible();
  await expect(ibkr.getByRole("row", { name: /^AAA/ }).first()).toContainText(
    "$296.80",
  ); // IBKR's own figure
  await expect(ibkr.getByText("estimated")).toHaveCount(0);

  const moomoo = page.getByRole("region", { name: "Moomoo realized gains" });
  await expect(moomoo.getByText("estimated")).toBeVisible();
  await expect(moomoo.getByText("$38.57").first()).toBeVisible();
  await expect(moomoo.getByRole("row", { name: /^CCC/ }).first()).toContainText(
    "—",
  ); // no broker figure

  // The two brokers' totals must not be summed anywhere.
  await expect(page.getByText("$282.37")).toHaveCount(0);
});

test("withholding tab shows the effective rate", async ({ page }) => {
  await page.goto("/tax");
  await page.getByRole("button", { name: "All years" }).click();
  await page.getByRole("tab", { name: "Dividend withholding" }).click();
  await expect(page.getByText("30.0% effective rate")).toBeVisible();
});
