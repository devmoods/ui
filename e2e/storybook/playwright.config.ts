import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.STORYBOOK_PORT ?? 4320);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  // axe-core takes long on big pages with many workers.
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : 'list',
  globalSetup: './tests/setup.ts',
  globalTeardown: './tests/teardown.ts',
  use: { baseURL, locale: 'en-US' },
  projects: [
    {
      name: 'desktop',
      testIgnore: 'touch.spec.ts',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
    // A phone with touch, 390px wide.
    {
      name: 'phone',
      testIgnore: ['dev.spec.ts', 'shop.spec.ts'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  // The Storybook that scripts/test.sh builds, served from the repo root.
  webServer: {
    command: `pnpm exec vite preview --port ${port} --strictPort`,
    cwd: '../..',
    url: baseURL,
  },
});
