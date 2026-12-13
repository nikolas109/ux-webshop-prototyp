import { defineConfig } from 'vitest/config';

// Nur Unit-Tests; die Playwright-Tests unter tests/e2e laufen mit npm run test:e2e.
export default defineConfig({
  test: {
    include: ['src/**/*.test.js', 'scripts/**/*.test.mjs'],
  },
});
