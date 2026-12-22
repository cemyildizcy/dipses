import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e", timeout: 45_000, workers: 4, fullyParallel: true, reporter: "line",
  use: { baseURL: "http://localhost:3210", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }, { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } }],
  webServer: [
    { command: "node tests/e2e/fake-koeri.mjs", url: "http://127.0.0.1:32110/" },
    { command: "npm start", url: "http://localhost:3210", env: { DIPSES_FDSN_BASE: "http://127.0.0.1:32110/", DIPSES_TIMEOUT_MS: "7000" }, reuseExistingServer: false },
  ],
});
