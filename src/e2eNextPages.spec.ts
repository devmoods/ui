// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../e2e/next/app', import.meta.url));

// The index page of the Next.js test app lists every page. `docs` is made from
// llms.txt, and `api` has no pages. e2e/next/tests/hydration.spec.ts checks the
// links too, but only after a build that takes many minutes.
test('e2e/next/app/page.tsx lists every page of the app', () => {
  const index = fs.readFileSync(path.join(app, 'page.tsx'), 'utf8');
  const pages = fs
    .readdirSync(app, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && entry.name !== 'api' && entry.name !== 'docs',
    )
    .map((entry) => `/${entry.name}`);

  expect(pages).toContain('/kitchen');
  expect(pages.filter((page) => !index.includes(`'${page}'`))).toEqual([]);
});
