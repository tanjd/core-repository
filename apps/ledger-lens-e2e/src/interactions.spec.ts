import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

test("Cmd/Ctrl-K jumps to a symbol page with its lots, trades and dividends", async ({
  page,
}) => {
  await page.goto("/overview");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Jump to" }).fill("AAA");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/symbol\/AAA/);
  await expect(page.getByRole("heading", { name: /AAA/ })).toBeVisible();
  await expect(page.getByText("ALPHA CORP")).toBeVisible();
  // FIFO lot bought in the 2024 statement, closed in 2025.
  await expect(
    page.getByRole("table", { name: "Closed lots" }).getByText("$296.80"),
  ).toBeVisible();
  await expect(page.getByRole("table", { name: "Dividends" })).toBeVisible();
});

test("tables search, and export what is on screen as CSV", async ({ page }) => {
  await page.goto("/trades");
  const search = page.getByRole("textbox", { name: "Search Trades" });

  await search.fill("ZZZ");
  await expect(page.getByText("No matches for “ZZZ”.")).toBeVisible();

  await search.fill("CCC");
  await expect(
    page.getByRole("table", { name: "Trades" }).getByRole("row"),
  ).toHaveCount(3); // header + the two CCC trades

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("trades.csv");
  const csv = readFileSync(await file.path(), "utf8");
  expect(csv.split("\n")[0]).toContain("Symbol");
  expect(csv).toContain("CCC");
  expect(csv).not.toContain("AAA"); // only the filtered rows
});

test("overview leads with headline figures and labels approximate ones", async ({
  page,
}) => {
  await page.goto("/overview");
  const headline = page.getByRole("region", { name: "Headline figures" });
  await expect(headline.getByText(/^Net worth/)).toBeVisible();
  await expect(headline.getByText(/^Return/)).toBeVisible();
  await expect(headline.getByText(/^Income/)).toBeVisible();
  await expect(headline.getByText("estimated").first()).toBeVisible();

  // 2026 only has a Moomoo snapshot. Comparing its value with IBKR's 2025 NAV would read as a
  // crash, and it has no IBKR return/income — so those say so instead of showing 0 or a delta.
  await expect(headline.getByText("No IBKR statement for 2026")).toHaveCount(2);
  await expect(headline.getByText(/vs end 2025/)).toHaveCount(0);
});

test("theme cycles to dark, and Shift+P toggles privacy mode", async ({
  page,
}) => {
  await page.goto("/overview");
  const theme = page.getByRole("button", { name: /^Theme:/ });
  await theme.click(); // system -> light
  await theme.click(); // light -> dark
  await expect(page.locator("html")).toHaveClass(/dark/);

  const privacy = page.getByRole("button", { name: "Hide values" });
  await page.keyboard.press("Shift+P");
  await expect(
    page.getByRole("button", { name: "Show values" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Shift+P");
  await expect(privacy).toHaveAttribute("aria-pressed", "false");
});
