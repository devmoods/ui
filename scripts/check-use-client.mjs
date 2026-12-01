// Checks the 'use client' directives in dist/, so React Server Components
// can import the library. dist/ has one file per source file:
// - Every file that uses React must start with the directive.
// - The index.js barrel must not have it, so a Server Component can import
//   from it. React does not allow `export *` in a client file either.
// - The format entry, texts.js (the guide says a Server Component can read
//   `nbTexts`) and the files they import must not use React or have the
//   directive, so they can be used on the server.

/* eslint-disable no-console -- a command line script that prints results */

import fs from 'node:fs';
import path from 'node:path';

const dist = 'dist';
const clientEntries = ['helmet.js'];
const barrels = ['index.js'];
const serverEntries = ['format.js', 'texts.js'];

const directive = /^['"]use client['"];?/;
const reactImport =
  /from\s*['"](react|react-dom|@ariakit\/react|@dr\.pogodin\/react-helmet)(\/[^'"]*)?['"]/;
const localImport = /(?:from|import)\s*['"](\.\.?\/[^'"]+)['"]/g;

const read = (file) => fs.readFileSync(path.join(dist, file), 'utf8');
const errors = [];

for (const file of clientEntries) {
  if (!directive.test(read(file))) {
    errors.push(`${file} must start with 'use client'.`);
  }
}

for (const file of barrels) {
  if (directive.test(read(file))) {
    errors.push(
      `${file} must not be 'use client', so Server Components can import it.`,
    );
  }
}

const files = fs
  .readdirSync(dist, { recursive: true })
  .map((file) => file.split(path.sep).join('/'))
  .filter((file) => file.endsWith('.js'));

for (const file of files) {
  const code = read(file);
  if (reactImport.test(code) && !directive.test(code)) {
    errors.push(`${file} uses React and must start with 'use client'.`);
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
  const code = read(file);
  if (directive.test(code)) {
    errors.push(`${file} is used on the server and must not be 'use client'.`);
  }
  if (reactImport.test(code)) {
    errors.push(`${file} is used on the server and must not import React.`);
  }
  for (const [, imported] of code.matchAll(localImport)) {
    queue.push(path.posix.join(path.posix.dirname(file), imported));
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log("'use client' is set on the client files in dist/.");
}
