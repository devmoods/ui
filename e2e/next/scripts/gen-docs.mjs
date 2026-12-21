// Makes one page per ```tsx example in llms.txt, so every example is built,
// server rendered and hydrated by the tests. Finds the blocks and components
// with scripts/docs-examples.mjs in the library, like scripts/check-docs.mjs.
//
// - examples/exN.tsx: the example as written. The CSS imports are removed,
//   since app/layout.tsx imports the CSS.
// - app/docs/N/page.tsx: renders every exported component. A block with a
//   default export is a page itself, and is used as it is.
// - examples/<Name>.ts: re-exports each exported component, so other pages
//   can import an example by name, like `../../examples/LinkButton`.
// - examples/manifest.json: the list of pages, read by the tests.
//
// A root layout (a block that renders <html>) gets no page, as the app has a
// root layout already. `next build` still type-checks it, and
// src/llmsLanguage.spec.tsx in the library renders it.
//
// Props for components that need them are in docs-props.tsx.

/* eslint-disable no-console -- a command line script that prints results */

import fs from 'node:fs';
import path from 'node:path';

import {
  exampleBlocks,
  exportedComponents,
  hasDefaultExport,
  isRootLayout,
} from '../../../scripts/docs-examples.mjs';

const root = path.resolve(import.meta.dirname, '..');
const guide = path.join(root, '..', '..', 'llms.txt');
const examplesDir = path.join(root, 'examples');
const pagesDir = path.join(root, 'app', 'docs');

fs.rmSync(examplesDir, { recursive: true, force: true });
fs.rmSync(pagesDir, { recursive: true, force: true });
fs.mkdirSync(examplesDir, { recursive: true });

const blocks = exampleBlocks(fs.readFileSync(guide, 'utf8'));

const manifest = [];
blocks.forEach((code, n) => {
  const source = code.replace(/^import '@devmoods\/ui\/[^']*\.css';.*\n/gm, '');
  fs.writeFileSync(path.join(examplesDir, `ex${n}.tsx`), source);
  if (isRootLayout(source)) {
    return;
  }

  const modulePath = `../../../examples/ex${n}`;
  const exported = exportedComponents(source);
  let page;
  if (hasDefaultExport(source)) {
    page = `export { default } from '${modulePath}';\n`;
  } else {
    // Components with no parameters are rendered without props.
    const components = exported.map(({ name, hasProps }) =>
      hasProps ? `<${name} {...props.${name}} />` : `<${name} />`,
    );
    page = [
      `'use client';`,
      ``,
      `import * as example from '${modulePath}';`,
      exported.length > 0
        ? `import { ${exported.map((e) => e.name).join(', ')} } from '${modulePath}';`
        : null,
      exported.some((e) => e.hasProps)
        ? `import { props } from '../../../docs-props';`
        : null,
      ``,
      `export default function Page() {`,
      `  return (`,
      `    <>`,
      `      <p id="exports">{Object.keys(example).join(', ')}</p>`,
      ...components.map((c) => `      ${c}`),
      `    </>`,
      `  );`,
      `}`,
      ``,
    ]
      .filter((line) => line !== null)
      .join('\n');
  }

  for (const { name } of exported) {
    const file = path.join(examplesDir, `${name}.ts`);
    if (fs.existsSync(file)) {
      throw new Error(`Two examples in llms.txt export ${name}.`);
    }
    fs.writeFileSync(file, `export { ${name} } from './ex${n}';\n`);
  }

  fs.mkdirSync(path.join(pagesDir, String(n)), { recursive: true });
  fs.writeFileSync(path.join(pagesDir, String(n), 'page.tsx'), page);
  const names = [
    ...source.matchAll(
      /^export (?:default )?(?:async )?(?:function|const) (\w+)/gm,
    ),
  ].map(([, name]) => name);
  manifest.push({ path: `/docs/${n}`, names });
});

fs.writeFileSync(
  path.join(examplesDir, 'manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
console.log(
  `Made ${manifest.length} pages from the ${blocks.length} examples in llms.txt.`,
);
