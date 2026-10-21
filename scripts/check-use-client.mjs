// Checks the 'use client' directives in dist/, so React Server Components
// can import the library. Every file that uses React must start with the
// directive. The format entry and the files it imports must not use React
// or have the directive, so they can be called on the server.

/* eslint-disable no-console -- a command line script that prints results */

import fs from 'node:fs';
import path from 'node:path';

const dist = 'dist';
const clientEntries = ['index.js', 'forms.js', 'forms-widgets.js', 'helmet.js'];
const serverEntries = ['format.js'];

const directive = /^['"]use client['"];?/;
const reactImport =
  /from\s*['"](react|react-dom|@ariakit\/react|@dr\.pogodin\/react-helmet)(\/[^'"]*)?['"]/;
const localImport = /(?:from|import)\s*['"]\.\/([^'"]+)['"]/g;

const read = (file) => fs.readFileSync(path.join(dist, file), 'utf8');
const errors = [];

for (const file of clientEntries) {
  if (!directive.test(read(file))) {
    errors.push(`${file} must start with 'use client'.`);
  }
}

for (const file of fs.readdirSync(dist).filter((f) => f.endsWith('.js'))) {
  const code = read(file);
  if (reactImport.test(code) && !directive.test(code)) {
    errors.push(`${file} uses React and must start with 'use client'.`);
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
    queue.push(imported);
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log("'use client' is set on the client files in dist/.");
}
