const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  reporter: [["list"], ["json", { outputFile: "test-results/pw-tests.json" }]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "https://www.wook.pt/",
    headless: false,
    locale: "pt-PT",
    viewport: { width: 1366, height: 800 },
    trace: "on-first-retry",
  },
});
