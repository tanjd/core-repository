import { test, expect } from "@playwright/test";

test("sidebar is one grouped list, not one list per broker", async ({
  page,
}) => {
  await page.goto("/overview");
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const group of ["Portfolio", "Activity", "Performance", "Data"]) {
    await expect(nav.getByText(group, { exact: true })).toBeVisible();
  }
  await expect(nav.getByRole("link", { name: "Trades" })).toHaveCount(1);
});

test("broker switch lives in the URL and survives a reload", async ({
  page,
}) => {
  await page.goto("/trades");
  const group = page.getByRole("radiogroup", { name: "Broker" });
  await expect(group.getByRole("radio", { name: "All" })).toBeChecked();

  await group.getByRole("radio", { name: "Moomoo" }).click();
  await expect(page).toHaveURL(/broker=moomoo/);

  await page.reload();
  await expect(group.getByRole("radio", { name: "Moomoo" })).toBeChecked();
  // Nav links carry the filter along.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Holdings" })
    .click();
  await expect(page).toHaveURL(/\/holdings\?broker=moomoo/);
});

test("a page the broker's exports can't feed explains itself instead of showing nothing", async ({
  page,
}) => {
  await page.goto("/income?broker=moomoo");
  await expect(
    page.getByRole("heading", {
      name: "Income isn't available for Moomoo",
    }),
  ).toBeVisible();
  // The nav item is disabled, not a dead link.
  await expect(
    page
      .getByRole("navigation", { name: "Main" })
      .getByText("Income", { exact: true }),
  ).toHaveAttribute("aria-disabled", "true");

  await page.getByRole("link", { name: "Show all brokers" }).click();
  await expect(page).not.toHaveURL(/broker=/);
});

test("year-to-date data is called out on every page", async ({ page }) => {
  await page.goto("/holdings");
  await expect(page.getByText("2026 is year-to-date")).toBeVisible();
});
