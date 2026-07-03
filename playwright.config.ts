import { defineConfig, devices } from "@playwright/test";

// E2E smoke tests against the running preview/dev server.
// Set PLAYWRIGHT_BASE_URL when running against a deployed environment.
const iPhone = devices["iPhone 13"];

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
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : undefined,
  },
  projects: [
    {
      name: "chromium-desktop",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium-mobile",
      use: {
        // Force chromium engine while keeping the iPhone 13 viewport / UA.
        browserName: "chromium",
        viewport: iPhone.viewport,
        userAgent: iPhone.userAgent,
        deviceScaleFactor: iPhone.deviceScaleFactor,
        isMobile: iPhone.isMobile,
        hasTouch: iPhone.hasTouch,
      },
    },
  ],
});
