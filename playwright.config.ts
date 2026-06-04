import { defineConfig, devices } from "@playwright/test";

// E2E smoke tests against the running preview/dev server.
// Set PLAYWRIGHT_BASE_URL when running against a deployed environment.
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:8080",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"], browserName: "chromium" } },
    { name: "chromium-mobile",  use: { ...devices["iPhone 13"],      browserName: "chromium" } },
  ],
});
