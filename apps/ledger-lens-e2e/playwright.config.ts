import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { nxE2EPreset } from "@nx/playwright/preset";
import { workspaceRoot } from "@nx/devkit";

const baseURL = process.env["BASE_URL"] || "http://localhost:3000";

export default defineConfig({
  ...nxE2EPreset(__filename, { testDir: "./src" }),
  // Specs share one seeded database, so run them serially: a spec that re-uploads a
  // statement replaces rows another spec may be reading.
  workers: 1,
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  /* Two real servers, not mocks (same approach as apps/bookshelf-e2e — see its CLAUDE.md for the
   * rationale): the FastAPI backend on :8000 (the frontend's default BACKEND_URL) and a
   * production `next start` on :3000. The build runs as the cached Nx pre-step
   * `ledger-lens-e2e:e2e-build`.
   *
   * The data dir is wiped on every run so the DB starts empty; `seed.setup.ts` then uploads the
   * synthetic fixtures through the real /api/upload endpoint. `uvicorn` is invoked directly (not
   * via `nx serve`) so Playwright owns the process and teardown kills the whole tree. */
  webServer: [
    {
      command:
        "rm -rf data/e2e && mkdir -p data/e2e && uv run uvicorn app.main:app --port 8000",
      url: "http://localhost:8000/health",
      reuseExistingServer: !process.env.CI,
      cwd: join(workspaceRoot, "apps/ledger-lens-backend"),
      env: {
        LEDGER_DATA_DIR: "./data/e2e",
        LEDGER_CORS_ORIGINS: "http://localhost:3000",
        // Explicitly blank so a dev's exported token can't lock the suite out.
        LEDGER_API_TOKEN: "",
      },
    },
    {
      command: "pnpm exec next start apps/ledger-lens --port 3000",
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      cwd: workspaceRoot,
      env: { BACKEND_URL: "http://localhost:8000", LEDGER_API_TOKEN: "" },
    },
  ],
  projects: [
    { name: "setup", testMatch: /seed\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
});
