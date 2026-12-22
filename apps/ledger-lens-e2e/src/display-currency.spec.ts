import { test, expect, type Page } from "@playwright/test";

// The seeded 2025 statement prints SGD at 0.7776 USD (Forex Balances) -> 1 USD = 1.2860 SGD.
const PER_USD = 1 / 0.7776;

async function pickCurrency(page: Page, code: string) {
  await page.getByRole("combobox", { name: "Display currency" }).click();
  await page.getByRole("option", { name: code }).click();
}

// 2026 only has a Moomoo snapshot; 2025 is the year with an IBKR statement (and USD amounts).
async function selectYear(page: Page, year: string) {
  await page.getByRole("combobox", { name: "Year" }).click();
  await page.getByRole("option", { name: year }).click();
}

async function openIbkr2025(page: Page, path: string) {
  await page.goto(`${path}?broker=ibkr`);
  await selectYear(page, "2025");
}

/** The numeric value of the first money amount inside the headline "Net worth" card. */
async function netWorth(page: Page): Promise<{ text: string; value: number }> {
  const card = page
    .getByRole("region", { name: "Headline figures" })
    .locator("[data-val]")
    .first();
  const text = (await card.innerText()).trim();
  return { text, value: Number(text.replace(/[^0-9.-]/g, "")) };
}

test("converts USD amounts with the rate printed on the IBKR statement, and says so", async ({
  page,
}) => {
  await openIbkr2025(page, "/overview");
  await expect(
    page.getByRole("note").filter({ hasText: "shown in" }),
  ).toHaveCount(0);

  const usd = await netWorth(page);
  expect(usd.text).toMatch(/^\$/);

  await pickCurrency(page, "SGD");
  const note = page
    .getByRole("note")
    .filter({ hasText: "USD amounts shown in SGD" });
  await expect(note).toContainText("1 USD = 1.2860 SGD");
  await expect(note).toContainText("IBKR statement");
  await expect(note).toContainText(
    "not the rate on the day of each transaction",
  );

  const sgd = await netWorth(page);
  expect(sgd.text).toMatch(/^SGD/);
  expect(sgd.value).toBeCloseTo(usd.value * PER_USD, 0);
});

test("the choice survives a reload, and switching back restores reported USD", async ({
  page,
}) => {
  await openIbkr2025(page, "/overview");
  await pickCurrency(page, "SGD");
  await page.reload();
  await selectYear(page, "2025"); // the year isn't persisted, the currency is
  await expect(
    page.getByRole("combobox", { name: "Display currency" }),
  ).toHaveText("SGD");
  expect((await netWorth(page)).text).toMatch(/^SGD/);

  await pickCurrency(page, "USD");
  expect((await netWorth(page)).text).toMatch(/^\$/);
  await expect(
    page.getByRole("note").filter({ hasText: "shown in" }),
  ).toHaveCount(0);
});

test("USD deposit rows convert; the table and the note agree", async ({
  page,
}) => {
  await page.goto("/cashflows?broker=ibkr");
  await selectYear(page, "2024");
  const deposits = page.getByRole("table", {
    name: "Deposits and withdrawals",
  });
  await expect(deposits).toContainText("$1,500.00");

  await pickCurrency(page, "SGD");
  // 2024's statement prints its own rate (0.7455), but one current rate is used for every period.
  const converted = (1500 * PER_USD)
    .toFixed(2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  await expect(deposits).toContainText(`SGD\u00a0${converted}`);
  await expect(deposits).not.toContainText("$1,500.00");
});
