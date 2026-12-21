// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.dirname(fileURLToPath(import.meta.url));

// The code that goes into dist/, without tests and the storybook.
const sourceFiles = fs
  .globSync('**/*.{ts,tsx}', {
    cwd: src,
    exclude: (file) =>
      /\.(spec|stories)\.tsx?$|\.d\.ts$/.test(file) ||
      /(^|\/)(__tests__|__mocks__|storybook)$/.test(file),
  })
  .filter((file) => !/\.(spec|stories)\.tsx?$|\.d\.ts$/.test(file));

test('finds the source files', () => {
  expect(sourceFiles).toContain('Spreadsheet/formula.ts');
  expect(sourceFiles.some((file) => file.includes('storybook/'))).toBe(false);
});

// llms.txt promises Safari 16.2. Safari reads a regex lookbehind only from
// 16.4, and a regex it can not read fails the whole bundle, so every
// component breaks.
test('uses no regex lookbehind', () => {
  const withLookbehind = sourceFiles.filter((file) =>
    /\(\?<[=!]/.test(fs.readFileSync(path.join(src, file), 'utf8')),
  );

  expect(withLookbehind).toEqual([]);
});
