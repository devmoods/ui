import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { type ComponentType, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';

import { Loader } from './Loader';

// Renders the Next.js root layout from llms.txt, to check that the page
// language it teaches matches its texts. Screen readers pick their voice
// from `lang`.

const src = path.dirname(fileURLToPath(import.meta.url));
const blocks = [
  ...fs
    .readFileSync(path.join(src, '..', 'llms.txt'), 'utf8')
    .matchAll(/```tsx\n([\s\S]*?)```/g),
].map(([, code]) => code);

// A name of its own, so two runs at once do not share the file.
const file = path.join(
  src,
  `__llmsLanguage_${process.pid}_${Math.random().toString(36).slice(2)}.tsx`,
);

afterAll(() => fs.rmSync(file, { force: true }));

async function loadExample(code: string) {
  fs.writeFileSync(
    file,
    code
      .replace(/^import '@devmoods\/ui\/[^']*\.css';.*\n/gm, '')
      .replaceAll("'@devmoods/ui'", "'./index'"),
  );
  return (await import(/* @vite-ignore */ file)) as {
    default: ComponentType<{ children: ReactNode }>;
  };
}

test('the root layout in llms.txt sets lang to the language of its texts', async () => {
  const layouts = blocks.filter((code) =>
    /^export default function RootLayout/m.test(code),
  );
  expect(layouts).toHaveLength(1);

  const { default: RootLayout } = await loadExample(layouts[0]);
  const html = renderToString(
    <RootLayout>
      <Loader />
    </RootLayout>,
  );

  expect(html).toMatch(/^<html lang="nb">/);
  // The Norwegian word, so the texts are in the language of the page.
  expect(html).toContain('aria-label="Laster"');
});
