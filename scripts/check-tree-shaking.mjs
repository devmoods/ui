// Checks that apps only get the code they import from the built library.
// Bundles small imports from dist/ with esbuild, the way an app does, and
// fails when the output has code from a file the imported module does not
// import, or when it is larger than its budget. Runs after the build
// (postbuild.sh). Prints the sizes.
//
// It fails when the build is one big file again: bundlers keep every
// top-level call in a file they can not prove is pure, like `memo()` and
// `createContext()`, and what it uses.

/* eslint-disable no-console -- a command line script that prints results */

import fs from 'node:fs';
import zlib from 'node:zlib';

import * as esbuild from 'esbuild';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

// `uses`: the file in dist/ with the imported code. Only it and the files
// it imports may end up in the app.
// `without`: paths (or parts of paths) that must add no code, even though
// `uses` imports them. For code that is expensive when it loads.
// `notIn`: text that must not be in the bundle, like the words of texts
// the app did not import. Only ASCII: esbuild escapes other letters.
// `maxGzip`: the most KB the bundle may be, after gzip. A bit above the
// size today, so a heavy new dependency or a big import is seen. Raise it
// when the code really needs it.
const cases = [
  {
    code: "export { nbTexts } from '@devmoods/ui';",
    uses: 'dist/texts.js',
    notIn: ['Biletvising', 'Image viewer'],
  },
  {
    code: "export { nnTexts } from '@devmoods/ui';",
    uses: 'dist/texts.js',
    notIn: ['Bildevisning', 'Image viewer'],
  },
  {
    code: "export { Button } from '@devmoods/ui';",
    uses: 'dist/Button.js',
    // Creates the default theme and React contexts when it loads.
    without: ['dist/theme.js'],
    maxGzip: 5,
  },
  {
    code: "export { Input } from '@devmoods/ui';",
    uses: 'dist/Input.js',
    without: ['dist/theme.js'],
    maxGzip: 2,
  },
  // Ariakit and date-fns. Only what the picker uses.
  {
    code: "export { DatePicker } from '@devmoods/ui';",
    uses: 'dist/DatePicker.js',
    maxGzip: 50,
  },
  {
    code: "export { useQuery } from '@devmoods/ui';",
    uses: 'dist/useQuery.js',
    // Not free of side effects, so bundlers keep it once it is imported.
    without: ['node_modules/classnames/'],
    maxGzip: 2.5,
  },
  {
    code: "export { formatCurrency } from '@devmoods/ui/format';",
    uses: 'dist/format/currency.js',
  },
  {
    code: "export { Helmet } from '@devmoods/ui/helmet';",
    uses: 'dist/helmet.js',
  },
  // Everything.
  { code: "export * from '@devmoods/ui';", maxGzip: 165 },
];

// Dependencies are bundled, like in an app, so the check also sees a
// package the app does not need, like classnames for nbTexts. Only the
// peer dependencies, which every app has anyway, are left out.
const external = Object.keys(pkg.peerDependencies ?? {});

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const errors = [];

for (const { code, uses, without = [], notIn = [], maxGzip } of cases) {
  // The package imports itself by name, so the `exports` in package.json
  // and its "sideEffects" are used, like in an app.
  const result = await esbuild.build({
    stdin: { contents: code, resolveDir: process.cwd(), loader: 'js' },
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    external,
    outfile: 'out.js',
    write: false,
    metafile: true,
    logLevel: 'silent',
  });

  const output = result.outputFiles[0].contents;
  const gzip = zlib.gzipSync(output).length;
  console.log(`${code.padEnd(56)} ${kb(output.length)} (${kb(gzip)} gzip)`);
  if (maxGzip != null && gzip > maxGzip * 1024) {
    errors.push(
      `${code}\n  is ${kb(gzip)} after gzip. The budget is ${maxGzip} KB. Check what the bundle got (esbuild --analyze), or raise maxGzip in scripts/check-tree-shaking.mjs if the code needs it.`,
    );
  }

  // The first few are enough to see what is wrong.
  const warnings = await esbuild.formatMessages(result.warnings.slice(0, 3), {
    kind: 'warning',
  });
  for (const message of warnings) {
    errors.push(`${code}\n${message}`);
  }
  if (result.warnings.length > warnings.length) {
    errors.push(
      `${code}\n  and ${result.warnings.length - warnings.length} more warnings`,
    );
  }

  const text = new TextDecoder().decode(output);
  for (const words of notIn) {
    if (text.includes(words)) {
      errors.push(`${code}\n  must not have the text "${words}"`);
    }
  }

  if (!uses) {
    continue;
  }

  const { inputs } = result.metafile;
  if (!inputs[uses]) {
    errors.push(
      `${code}\n  ${uses} is not in the bundle. The build must make one file per source file (preserveModules in rollup.config.js).`,
    );
    continue;
  }

  // The entry, like the index.js barrel, has no code of its own, but
  // esbuild counts the imports of the peer dependencies there.
  const entry = inputs['<stdin>'].imports[0].path;
  const allowed = new Set([entry]);
  const seen = new Set();
  const queue = [uses];
  while (queue.length > 0) {
    const file = queue.shift();
    if (seen.has(file)) {
      continue;
    }
    seen.add(file);
    allowed.add(file);
    queue.push(
      ...inputs[file].imports.filter((i) => !i.external).map((i) => i.path),
    );
  }

  const files = Object.entries(result.metafile.outputs['out.js'].inputs)
    .filter(
      ([file, { bytesInOutput }]) => bytesInOutput > 0 && file !== '<stdin>',
    )
    .map(([file]) => file);
  const extra = files.filter((file) => !allowed.has(file));
  if (extra.length > 0) {
    errors.push(
      `${code}\n  also gets code it does not use from: ${extra.join(', ')}`,
    );
  }
  const unwanted = files.filter((file) =>
    without.some((part) => file.includes(part)),
  );
  if (unwanted.length > 0) {
    errors.push(
      `${code}\n  must get no code from: ${unwanted.join(', ')}. Import less from these files, or move what is used to its own file.`,
    );
  }
}

if (errors.length > 0) {
  console.error(`\n${errors.join('\n\n')}`);
  process.exitCode = 1;
} else {
  console.log(
    'Apps only get the code they import from dist/, and it is within budget.',
  );
}
