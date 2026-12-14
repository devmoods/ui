// @vitest-environment node
//
// Tests are written in TypeScript, also the ones that only read files.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// Dependencies, builds (also the old `lib/`) and other checkouts (dot
// folders like .worktrees).
const skip =
  /^lib$|(^|\/)(\.[^/]+|node_modules|dist[^/]*|coverage|test-results)$/;

function listFiles(dir: string, prefix = ''): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = prefix + entry.name;
    if (skip.test(file)) {
      return [];
    }
    if (entry.isDirectory()) {
      return listFiles(`${dir}/${entry.name}`, `${file}/`);
    }
    return [file];
  });
}

const testFile = /\.(spec|test)\.[cm]?[jt]sx?$/;

test('every test file is TypeScript', () => {
  const tests = listFiles(root).filter((file) => testFile.test(file));

  expect(tests).toContain('src/cssRules.spec.ts');
  expect(tests).toContain('e2e/storybook/tests/touch.spec.ts');
  expect(tests.filter((file) => !/\.tsx?$/.test(file))).toEqual([]);
});
