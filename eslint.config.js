import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import globals from 'globals';

export default [
  {
    ignores: [
      'dist/',
      '.astro/',
      '.vercel/',
      'node_modules/',
      'test-results/',
      'playwright-report/',
    ],
  },
  js.configs.recommended,
  ...astro.configs.recommended,
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },
  {
    // Playwright-Tests: Callbacks von page.evaluate laufen im Browser.
    files: ['tests/e2e/**/*.js'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    files: ['**/*.astro'],
    languageOptions: {
      // Astro erlaubt return im Frontmatter (z. B. Astro.rewrite, Astro.redirect).
      parserOptions: { ecmaFeatures: { globalReturn: true } },
      globals: { ...globals.node, ...globals.browser },
    },
  },
];
