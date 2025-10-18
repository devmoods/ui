/// <reference types="vitest" />

import 'dotenv/config';

import path from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: Number(process.env.PORT ?? '5173'),
    allowedHosts: ['localhost', '127.0.0.1', 'devmoods.test'],
  },
  plugins: [
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler', {}]],
      },
    }),
  ],
  resolve: {
    alias: {
      '@devmoods/ui': path.resolve(__dirname, './src/index.ts'),
      '@devmoods/forms/widgets': path.resolve(
        __dirname,
        './src/forms/widgets-ui/index.ts',
      ),
      '@devmoods/forms': path.resolve(__dirname, './src/forms/index.ts'),
    },
  },
  build: {
    outDir: 'dist-storybook',
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    coverage: {
      thresholds: { 100: true },
      exclude: [
        'src/**/*.stories.tsx',
        'src/storybook',
        'src/__mocks__',
        '*.config.*',
      ],
    },
  },
});
