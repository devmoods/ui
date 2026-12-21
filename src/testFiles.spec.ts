// @vitest-environment node
//
// Tests are written in TypeScript, also the ones that only read files.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// Folders with dependencies, builds and other checkouts (dot folders like
// .worktrees). `lib/` is an old build folder at the top.
const skipFolder = (folder: string) =>
  folder === 'lib' ||
  /(^|\/)(\.[^/]+|node_modules|dist|dist-storybook|coverage|test-results)$/.test(
    folder,
  );

const testFile = /\.(spec|test)\.[cm]?[jt]sx?$/;
const javaScript = /\.[cm]?jsx?$/;

function listTests(dir: string, prefix = ''): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = prefix + entry.name;
    if (entry.isDirectory()) {
      return skipFolder(file)
        ? []
        : listTests(path.join(dir, entry.name), `${file}/`);
    }
    return testFile.test(file) ? [file] : [];
  });
}

const javaScriptTests = (dir: string) =>
  listTests(dir).filter((file) => javaScript.test(file));

test('every test file is TypeScript', () => {
  expect(listTests(root).length).toBeGreaterThan(100);
  expect(javaScriptTests(root)).toEqual([]);
});

test('finds JavaScript tests in source folders only', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-files-'));
  const files = [
    'src/a.spec.mjs',
    'src/b.test.cjs',
    'src/c.spec.jsx',
    'src/distance.spec.js',
    'src/distribution/d.spec.js',
    'src/lib/e.spec.js',
    'e2e/next/tests/f.spec.js',
    'src/ok.spec.ts',
    'src/ok.spec.tsx',
    'src/ok.spec.mts',
    'src/ok.spec.cts',
    'src/helper.js',
    'dist/g.spec.js',
    'dist-storybook/h.spec.js',
    'lib/i.spec.js',
    'coverage/j.spec.js',
    'node_modules/k/l.spec.js',
    'e2e/next/node_modules/m.spec.js',
    'e2e/next/.next/n.spec.js',
    '.worktrees/o/src/p.spec.js',
  ];
  try {
    for (const file of files) {
      fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      fs.writeFileSync(path.join(dir, file), '');
    }

    expect(javaScriptTests(dir).sort()).toEqual([
      'e2e/next/tests/f.spec.js',
      'src/a.spec.mjs',
      'src/b.test.cjs',
      'src/c.spec.jsx',
      'src/distance.spec.js',
      'src/distribution/d.spec.js',
      'src/lib/e.spec.js',
    ]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
