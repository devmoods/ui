import 'dotenv/config';
import fs from 'node:fs';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';

import { storySourcePlugin } from './src/storybook/storySourcePlugin.ts';

// Numbers for the front page of the storybook.
function getStorybookStats() {
  const sourceFiles = fs.globSync('src/**/*.{ts,tsx,scss,css}', {
    exclude: (file) =>
      /\.(stories\.tsx|spec\.tsx?|d\.ts)$/.test(file) ||
      /(^|\/)(__tests__|__mocks__|storybook)$/.test(file),
  });
  const linesOfCode = sourceFiles
    .map((file) => fs.readFileSync(file, 'utf8'))
    .flatMap((source) => source.split('\n'))
    .filter((line) => line.trim() !== '').length;

  // Components are the modules starting with an uppercase letter.
  const components =
    fs.readFileSync('src/index.ts', 'utf8').match(/from '\.\/[A-Z]/g)?.length ??
    0;

  return { components, linesOfCode };
}

export default defineConfig({
  define: {
    __STORYBOOK_STATS__: JSON.stringify(getStorybookStats()),
  },
  server: {
    host: '0.0.0.0',
    port: Number(process.env.PORT ?? '5173'),
    allowedHosts: ['localhost', '127.0.0.1', 'devmoods.test', '.ts.net'],
  },
  plugins: [storySourcePlugin(), react({})],
  build: {
    outDir: 'dist-storybook',
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    // e2e/ has its own Playwright tests (pnpm test:e2e:next). Worktrees in
    // .worktrees/ and .claude/ are other checkouts with their own tests.
    exclude: [
      ...configDefaults.exclude,
      '.worktrees/**',
      '.claude/**',
      'e2e/**',
    ],
    coverage: {
      thresholds: { 100: true },
      exclude: [
        'src/**/*.stories.tsx',
        'src/storybook',
        'src/__mocks__',
        'e2e',
        '*.config.*',
      ],
    },
    pool: 'vmThreads',
  },
});
