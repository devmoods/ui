// Type-checks the README examples in an app that installs the packed
// library, the way apps do. Runs after the build (postbuild.sh).
//
// scripts/check-docs.mjs checks the examples against src/, and leaves out
// the CSS imports. This check keeps them, so it fails when an entry point
// of the package, like `@devmoods/ui/styles.css`, has no types (#309). The
// app has no CSS declarations of its own, like a plain React app without a
// framework, and uses `noUncheckedSideEffectImports`, so TypeScript reports
// a CSS import it can not find. It also uses `exactOptionalPropertyTypes`, for
// a small app that passes what a hook gives to a prop.

/* eslint-disable no-console -- a command line script that prints results */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

const run = (command, args, options) => {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.error) {
    throw result.error;
  }
  return result;
};

const app = fs.mkdtempSync(path.join(os.tmpdir(), 'devmoods-ui-types-'));
try {
  const modules = path.join(app, 'node_modules');
  const installed = path.join(modules, '@devmoods', 'ui');
  fs.mkdirSync(installed, { recursive: true });

  const packed = run('pnpm', ['pack', '--out', path.join(app, 'ui.tgz')]);
  if (packed.status !== 0) {
    throw new Error(`pnpm pack failed:\n${packed.stderr}`);
  }
  const extracted = run('tar', [
    '-xzf',
    path.join(app, 'ui.tgz'),
    '-C',
    installed,
    '--strip-components=1',
  ]);
  if (extracted.status !== 0) {
    throw new Error(`tar failed:\n${extracted.stderr}`);
  }

  // The dependencies and peer dependencies come from this repo.
  for (const name of [
    ...Object.keys(pkg.dependencies),
    ...Object.keys(pkg.peerDependencies),
  ]) {
    const link = path.join(modules, name);
    fs.mkdirSync(path.dirname(link), { recursive: true });
    fs.symlinkSync(path.join(root, 'node_modules', name), link, 'dir');
  }

  fs.writeFileSync(
    path.join(app, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'es2022',
        lib: ['ES2022', 'DOM'],
        module: 'esnext',
        moduleResolution: 'bundler',
        jsx: 'react-jsx',
        strict: true,
        noEmit: true,
        noUncheckedSideEffectImports: true,
        exactOptionalPropertyTypes: true,
        skipLibCheck: true,
        types: [],
      },
      include: ['*.tsx'],
    }),
  );

  // Every entry point, so the check does not depend on the README.
  fs.writeFileSync(
    path.join(app, 'entries.tsx'),
    `import '@devmoods/ui/global.css';
import '@devmoods/ui/styles.css';
import '@devmoods/ui';
import '@devmoods/ui/format';
`,
  );
  // With `exactOptionalPropertyTypes`, an optional value from a hook only fits
  // a prop that takes `undefined`.
  fs.writeFileSync(
    path.join(app, 'stack.tsx'),
    `import {
  createStackHistory,
  MobileNavigationStack,
  type StackHistoryState,
  useStackHistory,
} from '@devmoods/ui';

const pages = createStackHistory();

// From before \`swipeBack\`.
export const start: StackHistoryState = {
  path: '',
  entries: [],
  animate: false,
};

export function App() {
  const { swipeBack } = useStackHistory(pages);
  return (
    <MobileNavigationStack
      views={[{ key: 'home', content: 'Home' }]}
      onBack={pages.back}
      swipeBack={swipeBack}
    />
  );
}
`,
  );
  const readme = fs.readFileSync('README.md', 'utf8');
  const examples = [...readme.matchAll(/^```tsx\n([\s\S]*?)^```/gm)].map(
    (match) => match[1],
  );
  examples.forEach((code, index) => {
    fs.writeFileSync(path.join(app, `readme-${index + 1}.tsx`), code);
  });

  const checked = run(
    path.join(root, 'node_modules', '.bin', 'tsc'),
    ['-p', '.'],
    { cwd: app },
  );
  if (checked.status !== 0) {
    console.error(
      `The entry points, README examples or stack.tsx do not compile in an app with the packed package:\n${checked.stdout}${checked.stderr}`,
    );
    process.exitCode = 1;
  } else {
    console.log(
      `${examples.length} README examples and all entry points compile with the packed package.`,
    );
  }
} finally {
  fs.rmSync(app, { recursive: true, force: true });
}
