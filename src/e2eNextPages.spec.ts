// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { pageList } from '../e2e/next/app/pageList';

const app = fileURLToPath(new URL('../e2e/next/app', import.meta.url));

// The index page has a link to every page of the Next.js test app, so each can
// be found by hand. The pages in `docs` are made from llms.txt, and the index
// gets them from the manifest. e2e/next/tests/hydration.spec.ts checks the
// links themselves.
test('e2e/next/app/pageList.ts has every page of the app', () => {
  const pages = (fs.readdirSync(app, { recursive: true }) as string[])
    .filter((file) => file.endsWith('/page.tsx') && !file.startsWith('docs/'))
    .map((file) => `/${path.dirname(file)}`);

  expect(pages).toContain('/mobile-page/chat');
  expect(pages.filter((page) => !pageList.includes(page))).toEqual([]);
});
