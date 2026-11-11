import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './test', timeout: 30000, workers: 1,
  testIgnore:'**/portal-e2e/**',
  use: { baseURL: 'http://127.0.0.1:4173', browserName: 'chromium', channel: 'msedge', headless: true },
  webServer: { command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4173 --strictPort', env: { CI: 'true' }, url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI }
});
