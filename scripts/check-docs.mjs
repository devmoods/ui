// Type-checks the code examples in the usage guide (llms.txt), so the docs
// never teach code that does not compile.
//
// Every ```tsx block must be a complete module. It is written to a temporary
// folder in src/, with package imports pointed at the source, and checked
// with tsc together with the rest of the project.

/* eslint-disable no-console -- a command line script that prints results */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const files = process.argv.slice(2);
if (files.length === 0) {
  files.push('llms.txt');
}

const dir = path.join('src', '__docs_check__');
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir);

// Next.js is not installed here. The examples are also built with the real
// Next.js in e2e/next.
fs.writeFileSync(
  path.join(dir, 'next-link.tsx'),
  `import { type ComponentProps } from 'react';

export default function Link(props: ComponentProps<'a'> & { href: string }) {
  return <a {...props} />;
}
`,
);

let count = 0;
for (const file of files) {
  const blocks = fs
    .readFileSync(file, 'utf8')
    .matchAll(/```tsx\n([\s\S]*?)```/g);

  for (const [, code] of blocks) {
    const source = code
      .replace(/^import '@devmoods\/ui\/[^']*\.css';.*\n/gm, '')
      .replaceAll("'@devmoods/ui/forms/widgets'", "'../forms/widgets-ui'")
      .replaceAll("'@devmoods/ui/forms'", "'../forms'")
      .replaceAll("'@devmoods/ui/format'", "'../format'")
      .replaceAll("'@devmoods/ui/helmet'", "'../helmet'")
      .replaceAll("'next/link'", "'./next-link'")
      .replaceAll("'@devmoods/ui'", "'../index'");
    const name = `${path.basename(file).replace(/\W/g, '_')}_${count}.tsx`;
    fs.writeFileSync(path.join(dir, name), source);
    count += 1;
  }
}

try {
  const result = spawnSync('npx', ['tsc', '--noEmit', '-p', '.'], {
    encoding: 'utf8',
  });
  const errors = `${result.stdout}${result.stderr}`
    .split('\n')
    .filter((line) => line.includes('__docs_check__'));

  if (result.status !== 0) {
    console.error(`Examples in ${files.join(', ')} do not compile:`);
    console.error(errors.length > 0 ? errors.join('\n') : result.stdout);
    process.exitCode = 1;
  } else {
    console.log(`${count} examples in ${files.join(', ')} compile.`);
  }
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
