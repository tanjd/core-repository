import { test, expect } from "@playwright/test";

test("the old P&L Analysis URL lands on the merged P&L & Tax page", async ({
  page,
}) => {
  await page.goto("/performance");
  await expect(page).toHaveURL(/\/tax\?tab=statement/);
  await expect(page.getByRole("heading", { name: /P&L & Tax/ })).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "IBKR statement P&L", selected: true }),
  ).toBeVisible();
});

test("the active tab is in the URL, and the IBKR-only tab hides for Moomoo", async ({
  page,
}) => {
  await page.goto("/tax");
  await page.getByRole("tab", { name: "Dividend withholding" }).click();
  await expect(page).toHaveURL(/tab=withholding/);
  await page.reload();
  await expect(
    page.getByRole("tab", { name: "Dividend withholding", selected: true }),
  ).toBeVisible();

  await page.goto("/tax?broker=moomoo&tab=statement");
  await expect(
    page.getByRole("tab", { name: "IBKR statement P&L" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("tab", { name: "Realized gains", selected: true }),
  ).toBeVisible();
});

test("the sidebar has a single P&L & Tax entry", async ({ page }) => {
  await page.goto("/overview");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "P&L & Tax" })).toHaveCount(1);
  await expect(nav.getByRole("link", { name: "P&L Analysis" })).toHaveCount(0);
});
