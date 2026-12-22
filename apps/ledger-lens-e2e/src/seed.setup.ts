import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test as setup, expect } from "@playwright/test";

// Synthetic, fake-account statements (also used by the backend's pytest suite). Uploaded through
// the real API so the whole ingest path is exercised, not just the read side.
// Stored under space-free names (the repo's pre-commit hook mishandles spaces); the value is the
// name the app's filename check requires at upload time.
const FIXTURES: Record<string, string> = {
  "U0000001_2024_2024.csv": "U0000001_2024_2024.csv",
  "U0000001_2025_2025.csv": "U0000001_2025_2025.csv",
  "moomoo-history.csv": "History-Margin Account(0001)-20260307-101500.csv",
  "moomoo-positions.csv": "Positions-Margin Account(0001)-20260307-101500.csv",
};

setup("seed fixtures", async ({ request }) => {
  for (const [stored, name] of Object.entries(FIXTURES)) {
    const res = await request.post("http://localhost:3000/api/upload", {
      multipart: {
        file: {
          name,
          mimeType: "text/csv",
          buffer: readFileSync(join(__dirname, "fixtures", stored)),
        },
      },
    });
    expect(res.ok(), `${name}: ${await res.text()}`).toBeTruthy();
  }

  // The backend's file watcher reacts to each saved CSV ~1.5s later (debounce). Wait it out so
  // specs see the settled state — and so a regression that re-ingests uploads shows up as a
  // duplicate history row instead of a flaky race.
  await new Promise((resolve) => setTimeout(resolve, 3000));
});
