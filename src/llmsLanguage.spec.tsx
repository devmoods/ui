import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { transformSync } from 'esbuild';
import { type ComponentType, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import * as jsxRuntime from 'react/jsx-runtime';

import * as library from './index';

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

// Compiled in memory, so no file is written. The example can only import
// the library and the JSX runtime.
const modules: Record<string, unknown> = {
  '@devmoods/ui': library,
  'react/jsx-runtime': jsxRuntime,
};

function loadExample(code: string) {
  const source = code.replace(/^import '@devmoods\/ui\/[^']*\.css';.*\n/gm, '');
  const compiled = transformSync(source, {
    loader: 'tsx',
    format: 'cjs',
    jsx: 'automatic',
  }).code;
  const module = { exports: {} as Record<string, unknown> };
  const require = (name: string) => {
    if (!(name in modules)) {
      throw new Error(`The example imports ${name}, which this test lacks.`);
    }
    return modules[name];
  };
  // Runs the compiled example from llms.txt, like a bundler would.
  // oxlint-disable-next-line typescript/no-implied-eval
  new Function('module', 'exports', 'require', compiled)(
    module,
    module.exports,
    require,
  );
  return module.exports as {
    default: ComponentType<{ children: ReactNode }>;
  };
}

test('the root layout in llms.txt sets lang to the language of its texts', () => {
  const layouts = blocks.filter((code) =>
    /^export default function RootLayout/m.test(code),
  );

  expect(layouts).toHaveLength(1);

  const { default: RootLayout } = loadExample(layouts[0]);
  const html = renderToString(
    <RootLayout>
      <Loader />
    </RootLayout>,
  );

  expect(html).toMatch(/^<html lang="nb">/);
  // The Norwegian word, so the texts are in the language of the page.
  expect(html).toContain('aria-label="Laster"');
});
