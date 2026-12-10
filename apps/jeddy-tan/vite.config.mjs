/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nxReadySignal } from "@nx/vite/plugins/nx-ready-signal.plugin";

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: "../../node_modules/.vite/apps/jeddy-tan",
  plugins: [react(), nxReadySignal()],
  server: {
    host: true,
  },
  build: {
    outDir: "../../dist/apps/jeddy-tan",
    emptyOutDir: true,
    reportCompressedSize: true,
  },
  test: {
    watch: false,
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/setupTests.js"],
    reporters: ["default"],
    coverage: {
      reportsDirectory: "../../coverage/apps/jeddy-tan",
      provider: "v8",
    },
  },
});
