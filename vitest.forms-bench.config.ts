import { fileURLToPath } from 'node:url';

import { build } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(async () => {
  const entry = fileURLToPath(
    new URL('./src/forms/benchmarks/runtime.ts', import.meta.url),
  );
  // Bundle in memory on every invocation so edits are always picked up, and
  // internal calls do not pay Vite's module-runner export-getter overhead.
  const bundle = await build({
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      write: false,
      minify: false,
      lib: { entry, formats: ['es'] },
      rolldownOptions: { external: ['react', 'react-fast-compare'] },
    },
  });
  const output = Array.isArray(bundle) ? bundle[0] : bundle;
  if (!('output' in output)) {
    throw new Error('Expected an in-memory benchmark bundle.');
  }
  const chunk = output.output.find(
    (item) => item.type === 'chunk' && item.isEntry,
  );
  if (!chunk || chunk.type !== 'chunk') {
    throw new Error('Benchmark entry chunk is missing.');
  }

  return {
    plugins: [
      {
        name: 'forms-benchmark-bundle',
        enforce: 'pre',
        load(id: string) {
          return id === entry ? chunk.code : undefined;
        },
      },
    ],
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    test: {
      environment: 'node',
      reporters: ['verbose'],
      fileParallelism: false,
      maxWorkers: 1,
      testTimeout: 120_000,
      benchmark: { include: ['src/forms/benchmarks/**/*.bench.ts'] },
    },
  };
});
