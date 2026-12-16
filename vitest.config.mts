import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // server-only throws outside a React server build; tests run server code directly.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  /**
   * Vite scans the project's HTML files to work out what to pre-bundle. Left to itself it
   * finds www/index.html — the phone app, a single page with ~100 KB of inline script —
   * and every test worker then dies at startup with "Cannot read properties of undefined
   * (reading 'config')", on files that have nothing to do with it. Point the scanner at the
   * website's own sources instead. (This is why `npm run check` failed after `build:apk`.)
   */
  optimizeDeps: { entries: ["src/**/*.{ts,tsx}"] },
  test: { include: ["src/**/*.test.ts"], exclude: ["**/node_modules/**", "www/**"], environment: "node" },
});
