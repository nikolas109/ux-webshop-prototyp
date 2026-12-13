import { defineConfig, devices } from '@playwright/test';

const PORT = 4321;

// Jeder Test läuft zweimal: mit JavaScript und ohne. Ohne JavaScript entspricht
// grob der Sicht von ChatGPT und Claude im normalen Chat.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'mit-js', use: { ...devices['Desktop Chrome'] } },
    { name: 'ohne-js', use: { ...devices['Desktop Chrome'], javaScriptEnabled: false } },
  ],
  webServer: {
    command: `npx astro dev --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
