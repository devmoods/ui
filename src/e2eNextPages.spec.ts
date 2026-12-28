// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../e2e/next/app', import.meta.url));

// The paths in the `pages` array, without the ones in a comment.
const listedPages = (source: string) => {
  const list = /^const pages = \[\n(.*?)^\];/ms.exec(source)?.[1] ?? '';
  return [...list.matchAll(/^ *'(.+)',$/gm)].map((match) => match[1]);
};

// The index page has a link to every page of the Next.js test app, so each can
// be found by hand. The pages in `docs` are made from llms.txt, and the index
// gets them from the manifest.
test('e2e/next/app/page.tsx lists every page of the app', () => {
  const listed = listedPages(
    fs.readFileSync(path.join(app, 'page.tsx'), 'utf8'),
  );

  const pages = (fs.readdirSync(app, { recursive: true }) as string[])
    .filter((file) => file.endsWith('/page.tsx') && !file.startsWith('docs/'))
    .map((file) => `/${path.dirname(file)}`);

  expect(pages).toContain('/mobile-page/chat');
  expect(pages.filter((page) => !listed.includes(page))).toEqual([]);
});

test('a page in a comment is not in the list', () => {
  const source = "const pages = [\n  '/a',\n  // '/a/b',\n];\n";

  expect(listedPages(source)).toEqual(['/a']);
});
