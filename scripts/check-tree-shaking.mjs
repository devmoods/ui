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
import path from 'node:path';
import vm from 'node:vm';

import * as esbuild from 'esbuild';
import { gzipSync } from 'fflate';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

// `uses`: the file in dist/ with the imported code. Only it and the files
// it imports may end up in the app.
// `without`: paths (or parts of paths) that must add no code, even though
// `uses` imports them. For code that is expensive when it loads.
// `notIn`: text that must not be in the bundle, like the words of texts
// the app did not import. Only ASCII: esbuild escapes other letters.
// `has`: text that must be in the bundle, like the dev warnings in a
// development build.
// `development`: bundle like an app in development. Without it, the
// bundle is minified, and esbuild sets NODE_ENV to production.
// `later`: a file the app must only load when it needs it, with `import()`.
// `maxGzip`: the most KB the bundle may be, after gzip, without what
// `import()` loads later. A bit above the size today, so a heavy new
// dependency or a big import is seen. Raise it when the code really needs
// it. Measured with fflate and not `node:zlib`, which gives other sizes in Node
// from Homebrew than in CI. fflate gives the same everywhere, about 4% more
// than zlib for the big ones.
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
    // The Norwegian texts are in LocaleProvider, not here.
    notIn: ['Lukk'],
    // Includes the English texts of all components (via CircularProgress ->
    // useText) and the bounded Intl cache.
    maxGzip: 5.4,
  },
  {
    code: "export { Input } from '@devmoods/ui';",
    uses: 'dist/Input.js',
    without: ['dist/theme.js'],
    // Includes the autoGrow fallback and its ref and form reset handling, and
    // the slot for the number a NumberInput sends.
    maxGzip: 2.9,
  },
  // Ariakit and date-fns. Only what the picker uses. About 0.5 KB is for
  // `name`: the fixed format in a form, and saving typed text first. About
  // 0.4 KB is for Tab out of the calendar, focus and presses on a phone, and
  // a new time zone. It has the English texts of all components, so new
  // texts make it bigger. It is ~53.9 KB.
  {
    code: "export { DatePicker } from '@devmoods/ui';",
    uses: 'dist/DatePicker.js',
    maxGzip: 54,
  },
  // The two providers share request handling. Each dialog ships separately.
  {
    code: "export { ConfirmProvider, useConfirm } from '@devmoods/ui';",
    uses: 'dist/Confirm.js',
    without: ['dist/ActionSheet.js'],
  },
  {
    code: "export { ActionSheetProvider, useActionSheet } from '@devmoods/ui';",
    uses: 'dist/ActionSheet.js',
    without: ['dist/Confirm.js'],
  },
  {
    code: "export { useQuery } from '@devmoods/ui';",
    uses: 'dist/useQuery.js',
    // Not free of side effects, so bundlers keep it once it is imported.
    without: ['node_modules/classnames/'],
    // Comparing nested downloads without reading lazy properties, knowing
    // which inputs the data came from (`keepData`), loading again by itself
    // (`refetchInterval`, about 0.35 KB) and keeping the error during a new
    // try (`lastError`) bring the import to about 3.4 KB gzip.
    maxGzip: 3.5,
  },
  {
    code: "export { useIsStandalone } from '@devmoods/ui';",
    uses: 'dist/useIsStandalone.js',
    maxGzip: 0.4,
  },
  {
    code: "export { formatCurrency } from '@devmoods/ui/format';",
    uses: 'dist/format/currency.js',
    // Dev warnings are dropped in production.
    notIn: ['is not a currency code', 'is not a language tag'],
  },
  // The app's bundler decides NODE_ENV, so dev warnings reach apps in
  // development.
  {
    code: "export { formatCurrency } from '@devmoods/ui/format';",
    development: true,
    has: ['is not a currency code', 'is not a language tag'],
  },
  {
    code: "export { Button } from '@devmoods/ui';",
    notIn: ['needs a name'],
  },
  {
    code: "export { Button } from '@devmoods/ui';",
    development: true,
    has: ['needs a name'],
  },
  {
    code: "export { ListGroup, ListGroupItem } from '@devmoods/ui';",
    uses: 'dist/ListGroup.js',
    without: ['dist/theme.js', '@ariakit'],
    // The menu of the row actions, with Ariakit. About 50 KB.
    later: 'dist/ListGroupMenu.js',
    // About 7.5 KB is the swipe, the long press, the buttons and the scroll to
    // them with Tab, which must be there for the first touch. It is ~10.7 KB.
    maxGzip: 10.8,
  },
  // The parts at the bottom of a phone page. The limits are 0.1 to 0.2 KB over
  // the size.
  {
    code: "export { FloatingBar } from '@devmoods/ui';",
    uses: 'dist/FloatingBar.js',
    without: ['dist/theme.js', 'dist/Button.js', '@ariakit'],
    maxGzip: 1.7,
  },
  {
    code: "export { FloatingButton } from '@devmoods/ui';",
    uses: 'dist/FloatingButton.js',
    without: ['dist/theme.js', '@ariakit'],
    maxGzip: 6.2,
  },
  // Most of it is the English texts of all components.
  {
    code: "export { MobileTabBar, MobileTabBarItem } from '@devmoods/ui';",
    uses: 'dist/MobileTabBar.js',
    without: ['dist/theme.js', 'dist/Button.js', '@ariakit'],
    maxGzip: 4.7,
  },
  // The field, its spinner and the English texts of all components.
  {
    code: "export { MessageInput } from '@devmoods/ui';",
    uses: 'dist/MessageInput.js',
    without: ['dist/theme.js', 'dist/Button.js', '@ariakit'],
    maxGzip: 7.1,
  },
  // Most of it is the English texts of all components.
  {
    code: "export { ScrollToEndButton } from '@devmoods/ui';",
    uses: 'dist/ScrollToEndButton.js',
    without: ['dist/theme.js', 'dist/Button.js', '@ariakit'],
    maxGzip: 3.5,
  },
  // With DateTimePicker, UploadList, the limits and messages of FileInput,
  // the options Picker loads from a server, the row actions of ListGroup,
  // createStackHistory, MobilePage, FloatingBar, MessageInput and
  // ScrollToEndButton, the sizes of a sheet and usePrompt (2.2 KB),
  // nativeLook, LoadError, useModalFor, Android Back for modals (~0.4 KB),
  // the work and the error in Dialog and useConfirm (~0.3 KB), the question of
  // a Modal with changes (~0.8 KB), what keeps the page still over the
  // keyboard and fades a slide under the clock in iOS, and MobileTabBar
  // (~0.5 KB), the full library gzips to ~228.6 KB.
  { code: "export * from '@devmoods/ui';", maxGzip: 228.8 },
];

// Dependencies are bundled, like in an app, so the check also sees a
// package the app does not need, like classnames for nbTexts. Only the
// peer dependencies, which every app has anyway, are left out.
const external = Object.keys(pkg.peerDependencies ?? {});

// Apps put what `import()` loads in files of their own, so it is not a part
// of what they load at the start.
const loadLater = {
  name: 'load-later',
  setup(build) {
    build.onResolve({ filter: /^\./ }, ({ kind, path: file, resolveDir }) =>
      kind === 'dynamic-import'
        ? { path: path.join(resolveDir, file), external: true }
        : null,
    );
  },
};

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const errors = [];

for (const {
  code,
  uses,
  without = [],
  notIn = [],
  has = [],
  development = false,
  later,
  maxGzip,
} of cases) {
  // The package imports itself by name, so the `exports` in package.json
  // and its "sideEffects" are used, like in an app.
  const result = await esbuild.build({
    stdin: { contents: code, resolveDir: process.cwd(), loader: 'js' },
    bundle: true,
    minify: !development,
    format: 'esm',
    platform: 'browser',
    define: development
      ? { 'process.env.NODE_ENV': JSON.stringify('development') }
      : {},
    external,
    outfile: 'out.js',
    plugins: [loadLater],
    write: false,
    metafile: true,
    logLevel: 'silent',
  });

  const output = result.outputFiles[0].contents;
  const gzip = gzipSync(output).length;
  const label = development ? `${code} (development)` : code;
  console.log(`${label.padEnd(56)} ${kb(output.length)} (${kb(gzip)} gzip)`);
  if (maxGzip != null && gzip > maxGzip * 1024) {
    errors.push(
      `${label}\n  is ${kb(gzip)} after gzip. The budget is ${maxGzip} KB. Check what the bundle got (esbuild --analyze), or raise maxGzip in scripts/check-tree-shaking.mjs if the code needs it.`,
    );
  }

  // The first few are enough to see what is wrong.
  const warnings = await esbuild.formatMessages(result.warnings.slice(0, 3), {
    kind: 'warning',
  });

  for (const message of warnings) {
    errors.push(`${label}\n${message}`);
  }
  if (result.warnings.length > warnings.length) {
    errors.push(
      `${label}\n  and ${result.warnings.length - warnings.length} more warnings`,
    );
  }

  const text = new TextDecoder().decode(output);

  for (const words of notIn) {
    if (text.includes(words)) {
      errors.push(`${label}\n  must not have the text "${words}"`);
    }
  }
  for (const words of has) {
    if (!text.includes(words)) {
      errors.push(`${label}\n  must have the text "${words}"`);
    }
  }

  if (!uses) {
    continue;
  }

  const { inputs } = result.metafile;
  if (!inputs[uses]) {
    errors.push(
      `${label}\n  ${uses} is not in the bundle. The build must make one file per source file (preserveModules in rollup.config.js).`,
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
      `${label}\n  also gets code it does not use from: ${extra.join(', ')}`,
    );
  }
  const unwanted = files.filter((file) =>
    without.some((part) => file.includes(part)),
  );
  if (later && (inputs[later] || !text.includes(path.basename(later)))) {
    errors.push(
      `${label}\n  must load ${later} later, with import(), and not at the start.`,
    );
  }
  if (unwanted.length > 0) {
    errors.push(
      `${label}\n  must get no code from: ${unwanted.join(', ')}. Import less from these files, or move what is used to its own file.`,
    );
  }
}

// In the browser there is no `process`. Bundlers like Vite replace
// `process.env.NODE_ENV`, but not `typeof process`, so a check on
// `typeof process` would hide the dev warnings there. Run a development
// build with no `process`, like Vite in the browser.
{
  const code = `import { formatCurrency } from '@devmoods/ui/format';
formatCurrency(1, { currency: 'kr', locale: 'not a tag!' });`;
  const result = await esbuild.build({
    stdin: { contents: code, resolveDir: process.cwd(), loader: 'js' },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify('development') },
    outfile: 'out.js',
    write: false,
    logLevel: 'silent',
  });
  const warnings = [];
  try {
    vm.runInNewContext(result.outputFiles[0].text, {
      Intl,
      console: { warn: (message) => warnings.push(String(message)) },
    });
  } catch (error) {
    errors.push(`formatCurrency in the browser\n  throws: ${error}`);
  }
  for (const words of ['is not a currency code', 'is not a language tag']) {
    if (!warnings.some((warning) => warning.includes(words))) {
      errors.push(
        `formatCurrency in the browser in development\n  does not warn "${words}". Check with process.env.NODE_ENV only, not typeof process.`,
      );
    }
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
