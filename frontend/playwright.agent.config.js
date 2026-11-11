import { defineConfig } from '@playwright/test';
// Start Vite on port 4175 before running this focused suite.
export default defineConfig({
  testDir: './test/agent', timeout: 30000, workers: 1,
  use: { baseURL: 'http://127.0.0.1:4175', browserName: 'chromium', channel: 'msedge', headless: true },
  reporter: [['list']]
});
