// Type-checks the code examples in the usage guide (llms.txt) and the
// README, so the docs never teach code that does not compile.
//
// Every ```tsx block must be a complete module. It is written to a temporary
// folder in src/, with package imports pointed at the source, and checked
// with tsc together with the rest of the project.
//
// It also checks that the guide names every component, hook and function
// the package exports, except the ones in `notInGuide`, that no two examples
// export the same component name, and that example components with props
// have props in e2e/next/docs-props.tsx.

/* eslint-disable no-console -- a command line script that prints results */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import ts from '@typescript/typescript6';
import * as esbuild from 'esbuild';

// Exports that apps do not need. Types are not checked.
const notInGuide = new Set([
  // Used by the components. Apps have their own.
  'ALERT_INTENTS',
  'FLEX_ALIGN',
  'FLEX_JUSTIFY',
  'TEXT_VARIANTS',
  'TEXT_WEIGHTS',
  'CssCustomProperty',
  'cssProxy',
  'adjustColor',
  'hexToHSLA',
  'hexToRGBA',
  'RGBAToHSLA',
  'RGBAToHex',
  'assignRef',
  'canUseDOM',
  'createCompare',
  'createNamedContext',
  'createSorter',
  'cx',
  'flatten',
  'groupBy',
  'hashKey',
  'indexByKey',
  'isDeepEqual',
  'requiredProp',
  'sortSelf',
  'toArray',
  'toCssLength',
  'withAs',
  'useButtonStyles',
  'useSafeLayoutEffect',
  // The parts of the groups. Apps use the groups.
  'CheckboxGroupContext',
  'useCheckboxGroupContext',
  'InlineCheckboxGroupLayout',
  'StandardCheckboxGroupLayout',
  'RadioGroupContext',
  'useRadioGroupContext',
  'InlineRadioGroupLayout',
  'StandardRadioGroupLayout',
  'useSwitchContext',
  'useResponsiveSidebarAppLayoutGlobalSidebar',
  // `useToast` shows it.
  'Toast',
  // The old form of `useModal`.
  'useModalState',
]);

// The names of the values each entry point exports.
async function exportedNames() {
  const entries = { '.': 'src/index.ts', format: 'src/format/index.ts' };
  const result = await esbuild.build({
    entryPoints: entries,
    bundle: true,
    write: false,
    metafile: true,
    format: 'esm',
    outdir: 'out',
    packages: 'external',
    loader: { '.scss': 'empty', '.css': 'empty', '.png': 'empty' },
    logLevel: 'error',
  });
  return Object.values(result.metafile.outputs).flatMap(
    (output) => output.exports,
  );
}

async function checkExportsInGuide(guide) {
  const names = await exportedNames();
  // Only code counts: examples and `inline code`. Names like Text, Card and
  // Link are also plain words.
  const code = [...guide.matchAll(/```[^\n]*\n([\s\S]*?)```|`([^`\n]+)`/g)]
    .map((match) => match[1] ?? match[2])
    .join('\n');
  const named = (name) => new RegExp(`\\b${name}\\b`).test(code);
  const missing = names.filter((name) => !notInGuide.has(name) && !named(name));
  const stale = [...notInGuide].filter(
    (name) => !names.includes(name) || named(name),
  );
  if (missing.length > 0) {
    console.error(
      `llms.txt does not name these exports. Explain them in the guide, or add them to notInGuide in scripts/check-docs.mjs:\n  ${missing.join('\n  ')}`,
    );
    process.exitCode = 1;
  }
  if (stale.length > 0) {
    console.error(
      `Remove these from notInGuide. They are in the guide, or not exported:\n  ${stale.join('\n  ')}`,
    );
    process.exitCode = 1;
  }
  if (missing.length === 0 && stale.length === 0) {
    console.log(
      `llms.txt names all ${names.length - notInGuide.size} exports.`,
    );
  }
}

// The keys of `export const props = { … }` in e2e/next/docs-props.tsx,
// which the pages made by gen-docs.mjs read as `props.<Name>`.
function propsKeys(file) {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  for (const statement of source.statements) {
    const exported = ts
      .getModifiers(statement)
      ?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!ts.isVariableStatement(statement) || !exported) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(source) !== 'props') {
        continue;
      }
      let object = declaration.initializer;
      while (
        object &&
        (ts.isSatisfiesExpression(object) ||
          ts.isAsExpression(object) ||
          ts.isParenthesizedExpression(object))
      ) {
        object = object.expression;
      }
      if (!object || !ts.isObjectLiteralExpression(object)) {
        break;
      }
      if (object.properties.some(ts.isSpreadAssignment)) {
        throw new Error(
          `${file}: name each example in \`props\`, not with a spread, so check:docs can read them.`,
        );
      }
      return new Set(object.properties.map((p) => p.name.getText(source)));
    }
  }
  throw new Error(`${file} has no \`export const props = { … }\`.`);
}

// e2e/next/scripts/gen-docs.mjs makes a page per example and a module per
// exported component, and renders a component with parameters with its props
// from e2e/next/docs-props.tsx. Find a clash or missing props here, not only
// after the long `pnpm test:e2e:next` build.
function checkExamplesForNext(guide) {
  const exported = [...guide.matchAll(/```tsx\n([\s\S]*?)```/g)]
    .filter(([, code]) => !/<html[\s>]/.test(code))
    .flatMap(([, code]) =>
      [...code.matchAll(/^export function ([A-Z]\w*)\((.)/gm)].map(
        ([, name, next]) => ({
          name,
          // A block with a default export is a page itself, with no props.
          hasProps: next !== ')' && !/^export default /m.test(code),
        }),
      ),
    );
  const names = exported.map((e) => e.name);
  const twice = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
  const propsFile = path.join('e2e', 'next', 'docs-props.tsx');
  const withProps = propsKeys(propsFile);
  const noProps = exported
    .filter((e) => e.hasProps && !withProps.has(e.name))
    .map((e) => e.name);
  if (twice.length > 0) {
    console.error(
      `Two examples in llms.txt export the same name. Give each its own name, as e2e/next imports them by name:\n  ${twice.join('\n  ')}`,
    );
    process.exitCode = 1;
  }
  if (noProps.length > 0) {
    console.error(
      `These example components in llms.txt take props. Add props for them to ${propsFile}:\n  ${noProps.join('\n  ')}`,
    );
    process.exitCode = 1;
  }
}

const files = process.argv.slice(2);
if (files.length === 0) {
  files.push('llms.txt', 'README.md');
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
    // The CSS is not built here. scripts/check-package-types.mjs checks
    // the README with its CSS imports, against the packed package.
    const source = code
      .replace(/^import '@devmoods\/ui\/[^']*\.css';.*\n/gm, '')
      .replaceAll("'@devmoods/ui/format'", "'../format'")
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

if (files.includes('llms.txt')) {
  const guide = fs.readFileSync('llms.txt', 'utf8');
  checkExamplesForNext(guide);
  await checkExportsInGuide(guide);
}
