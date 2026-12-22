import { test, expect } from "@playwright/test";

test.describe("first run", () => {
  test("an empty install shows a guided welcome instead of a blank dashboard", async ({
    page,
  }) => {
    // The suite's DB is always seeded, so simulate a fresh install at the network layer.
    for (const pattern of [
      "**/api/years",
      "**/api/brokers",
      "**/api/broker-info",
      "**/api/upload-history",
      "**/api/timeseries/**",
    ]) {
      await page.route(pattern, (route) =>
        route.fulfill({ json: [], contentType: "application/json" }),
      );
    }
    await page.goto("/overview");

    await expect(
      page.getByRole("heading", { name: "Welcome to Ledger Lens" }),
    ).toBeVisible();
    await expect(page.getByText("1. Export your statements")).toBeVisible();

    await page.getByRole("button", { name: "Import CSV" }).first().click();
    await expect(page.getByText("Drop CSV files here")).toBeVisible();
    await page.getByText("Where do I get these files?").click();
    await expect(page.getByText(/Activity, choose the period/)).toBeVisible();
  });
});

test.describe("phone layout", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("tables become cards, the broker switch gets its own row, nothing scrolls sideways", async ({
    page,
  }) => {
    await page.goto("/trades");

    await expect(
      page.getByRole("list", { name: "Trades (list)" }),
    ).toBeVisible();
    await expect(page.getByRole("table", { name: "Trades" })).toBeHidden();
    await expect(
      page.getByRole("radiogroup", { name: "Broker" }).first(),
    ).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("the drawer navigation reaches a page", async ({ page }) => {
    await page.goto("/overview");
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Risk" })
      .click();
    await expect(page).toHaveURL(/\/risk/);
  });
});

test.describe("dark mode", () => {
  test.use({ colorScheme: "dark" });

  test("follows the OS setting by default and keeps text legible", async ({
    page,
  }) => {
    await page.goto("/tax");
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Contrast sanity check: body text must be clearly lighter than the page background.
    const { fg, bg } = await page.evaluate(() => {
      // getComputedStyle may return oklch()/color(); a 1x1 canvas normalises any CSS colour to RGB.
      const ctx = document.createElement("canvas").getContext("2d");
      if (!ctx) throw new Error("no 2d canvas context");
      const lum = (css: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        const c = [...ctx.getImageData(0, 0, 1, 1).data]
          .slice(0, 3)
          .map((v) => {
            const x = v / 255;
            return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
          });
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      return {
        fg: lum(
          getComputedStyle(document.querySelector("h1") ?? document.body).color,
        ),
        bg: lum(getComputedStyle(document.body).backgroundColor),
      };
    });
    expect((fg + 0.05) / (bg + 0.05)).toBeGreaterThan(7);
  });
});
