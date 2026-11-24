import { defineConfig, devices } from "@playwright/test";

// Runs against an already-started production build (see audit/README.md). Never point BASE_URL at production.
const baseURL = process.env.BASE_URL || "http://localhost:3100";
if (/gov\.bd/.test(baseURL) && !process.env.ALLOW_REMOTE_TESTS) throw new Error("Refusing to run tests against a .gov.bd host");

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "audit/evidence/raw/playwright-results.json" }]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
