// Checks the 'use client' directives in dist/, so React Server Components
// can import the library. dist/ has one file per source file:
// - Server files stay plain modules, so Server Components can use them:
//   the index.js barrel, the format entry and its files, texts.js and the
//   CSS class names (*.module.scss.js). They must not have the directive or
//   import React. The barrel gets client references from the files it
//   points to.
// - Every other file must start with the directive. So the functions and
//   hooks a Server Component imports from the barrel are client references,
//   and can be passed to Client Components.
// - The format entry and texts.js may only import server files.
// - A client file must not use `export *` from our own files. React does
//   not allow it.

/* eslint-disable no-console -- a command line script that prints results */

import fs from 'node:fs';
import path from 'node:path';

const dist = 'dist';
const serverEntries = ['format.js', 'texts.js'];
const isServerFile = (file) =>
  ['index.js', 'texts.js', 'format.js'].includes(file) ||
  file.startsWith('format/') ||
  file.endsWith('.module.scss.js');

const directive = /^['"]use client['"];?/;
const reactImport =
  /from\s*['"](react|react-dom|@ariakit\/react|@dr\.pogodin\/react-helmet)(\/[^'"]*)?['"]/;
const localImport = /(?:from|import)\s*['"](\.\.?\/[^'"]+)['"]/g;

const read = (file) => fs.readFileSync(path.join(dist, file), 'utf8');
const errors = [];

const files = fs
  .readdirSync(dist, { recursive: true })
  .map((file) => file.split(path.sep).join('/'))
  .filter((file) => file.endsWith('.js'));

for (const file of files) {
  const code = read(file);
  if (isServerFile(file)) {
    if (directive.test(code)) {
      errors.push(
        `${file} must not be 'use client', so Server Components can use it.`,
      );
    }
    if (reactImport.test(code)) {
      errors.push(`${file} is used on the server and must not import React.`);
    }
  } else if (!directive.test(code)) {
    errors.push(`${file} must start with 'use client'.`);
  }
  if (directive.test(code) && /export\s*\*\s*from\s*['"]\./.test(code)) {
    errors.push(`${file} is 'use client' and must not use export * locally.`);
  }
}

const seen = new Set();
const queue = [...serverEntries];
while (queue.length > 0) {
  const file = queue.shift();
  if (seen.has(file)) {
    continue;
  }
  seen.add(file);
  for (const [, imported] of read(file).matchAll(localImport)) {
    const importedFile = path.posix.join(path.posix.dirname(file), imported);
    if (isServerFile(importedFile)) {
      queue.push(importedFile);
    } else {
      errors.push(
        `${file} is used on the server and must not import ${importedFile}.`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log("'use client' is set on the client files in dist/.");
}
