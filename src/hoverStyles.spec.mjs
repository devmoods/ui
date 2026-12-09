// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import postcss from 'postcss';
import * as sass from 'sass';

const src = fileURLToPath(new URL('.', import.meta.url));

// The published styles: not the storybook, and not the styles of stories.
const files = fs
  .readdirSync(src, { recursive: true })
  .filter(
    (file) =>
      file.endsWith('.scss') &&
      !file.startsWith('storybook') &&
      !file.endsWith('.stories.module.scss'),
  );

const inHoverMedia = (rule) => {
  for (let parent = rule.parent; parent; parent = parent.parent) {
    if (
      parent.type === 'atrule' &&
      parent.name === 'media' &&
      /\(hover:\s*hover\)/.test(parent.params)
    ) {
      return true;
    }
  }
  return false;
};

// A touch screen keeps :hover after a tap, so a hover style stays on until
// the user taps somewhere else.
test('hover styles are only for devices that can hover', () => {
  expect(files.length).toBeGreaterThan(50);
  const outside = [];
  for (const file of files) {
    const { css } = sass.compile(path.join(src, file), {
      loadPaths: [src],
    });
    postcss.parse(css).walkRules((rule) => {
      if (rule.selector.includes(':hover') && !inHoverMedia(rule)) {
        outside.push(`${file}: ${rule.selector.replace(/\s+/g, ' ')}`);
      }
    });
  }
  expect(outside).toEqual([]);
}, 30_000);
