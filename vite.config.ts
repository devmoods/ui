import 'dotenv/config';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';

import { blockingEntryPlugin } from './src/storybook/blockingEntryPlugin.ts';
import { storySourcePlugin } from './src/storybook/storySourcePlugin.ts';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: Number(process.env.PORT ?? '5173'),
    allowedHosts: ['localhost', '127.0.0.1', 'devmoods.test', '.ts.net'],
  },
  plugins: [storySourcePlugin(), blockingEntryPlugin(), react({})],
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
