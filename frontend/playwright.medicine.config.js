import { defineConfig } from '@playwright/test';
// Uses the already running local app; API fixtures are intercepted by these tests.
export default defineConfig({
  testDir: './test/portal',
  testMatch: ['medicineCatalog.spec.js', 'medicineNavigation.spec.js'],
  timeout: 30000, workers: 1, reporter: 'line',
  use: { baseURL: 'http://localhost:3000', browserName: 'chromium', channel: 'msedge', headless: true },
});
