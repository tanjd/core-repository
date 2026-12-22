import { defineConfig } from "vitest/config";

// Unit tests for pure helpers (formatters etc.); UI behaviour is covered by apps/ledger-lens-e2e.
export default defineConfig({
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
