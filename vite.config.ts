import 'dotenv/config';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: Number(process.env.PORT ?? '5173'),
    allowedHosts: ['localhost', '127.0.0.1', 'devmoods.test', '.ts.net'],
  },
  plugins: [react({})],
  build: {
    outDir: 'dist-storybook',
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    exclude: [...configDefaults.exclude, '.worktrees/**'],
    coverage: {
      thresholds: { 100: true },
      exclude: [
        'src/**/*.stories.tsx',
        'src/storybook',
        'src/__mocks__',
        'src/forms/benchmarks',
        '*.config.*',
      ],
    },
    pool: 'vmThreads',
  },
});
