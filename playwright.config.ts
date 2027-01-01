import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:4000', reducedMotion: 'reduce' },
  webServer: {
    command: 'npm run serve:ssr:ecom-app-fe',
    url: 'http://localhost:4000/status',
    timeout: 30000,
  },
});
