import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./test/portal-e2e",
  outputDir: './test-results/e2e',
  timeout: 45000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4174",
    browserName: "chromium",
    channel: "msedge",
    headless: true,
    timezoneId: "Asia/Dhaka",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node test/helpers/portalServer.cjs",
      url: "http://127.0.0.1:4181/health",
      timeout: 120000,
      reuseExistingServer: false,
      env: {
        MONGOMS_DOWNLOAD_DIR: "../backend/node_modules/.cache/mongodb-binaries",
      },
    },
    {
      command:
        "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4174 --strictPort",
      url: "http://127.0.0.1:4174",
      reuseExistingServer: false,
      env: { CI: "true", VITE_API_BASE_URL: "http://127.0.0.1:4181/api" },
    },
  ],
});
