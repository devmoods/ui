// @vitest-environment node

import {
  exampleBlocks,
  exportedComponents,
  hasDefaultExport,
  isRootLayout,
} from '../scripts/docs-examples.mjs';
import { propsKeys } from '../scripts/docs-props-keys.mjs';

describe('exportedComponents', () => {
  test('finds components with and without parameters', () => {
    expect(
      exportedComponents(
        [
          'export function Plain() {}',
          'export function OneLine({ id }: { id: string }) {}',
          'export function NextLine(',
          '  p: { id: string },',
          ') {}',
          'export function Generic<T>(p: { items: T[] }) {}',
          'export function SaveButton<T extends () => void>({ onSave }: { onSave: T }) {}',
          'export default function DefaultPage() {}',
          'export const Arrow = ({ title }: { title: string }) => null;',
          'export const NoParams = (() => null) satisfies () => null;',
          'export const Expression = function (p: { id: string }) {};',
          "export const theme = createTheme({ name: 'x' });",
          'export const useLower = (a: number) => a;',
          'export function Overloaded<T extends string>(p: { a: T }): null;',
          'export function Overloaded<T extends number>(p: { b: T }): null;',
          'export function Overloaded(p: object) { return null; }',
          'export function useNotAComponent(a: number) {}',
          'function NotExported(a: number) {}',
        ].join('\n'),
      ),
    ).toEqual([
      { name: 'Plain', hasProps: false },
      { name: 'OneLine', hasProps: true },
      { name: 'NextLine', hasProps: true },
      { name: 'Generic', hasProps: true },
      { name: 'SaveButton', hasProps: true },
      { name: 'Arrow', hasProps: true },
      { name: 'NoParams', hasProps: false },
      { name: 'Expression', hasProps: true },
      { name: 'Overloaded', hasProps: true },
    ]);
  });

  test('a parameter list that opens on one line and closes on the next has none', () => {
    expect(exportedComponents('export function Empty(\n) {}')).toEqual([
      { name: 'Empty', hasProps: false },
    ]);
  });
});

test('exampleBlocks, isRootLayout and hasDefaultExport read the blocks', () => {
  const blocks = exampleBlocks(
    [
      '```tsx',
      'export default function Layout() { return <html lang="en" />; }',
      '```',
      '```ts',
      'const notTsx = 1;',
      '```',
      '```tsx',
      'export function A() {}',
      '```',
    ].join('\n'),
  );

  expect(blocks).toHaveLength(2);
  expect(blocks.map(isRootLayout)).toEqual([true, false]);
  expect(blocks.map(hasDefaultExport)).toEqual([true, false]);
});

describe('propsKeys', () => {
  test('reads plain, quoted and shorthand keys of the exported props', () => {
    const keys = propsKeys(`
      const Todos = { userId: 1 };
      export const props = {
        Plain: { a: 1 },
        'Quoted': { a: 1 },
        Todos,
      };
    `);

    expect([...keys]).toEqual(['Plain', 'Quoted', 'Todos']);
  });

  test('does not read keys of another object', () => {
    const keys = propsKeys(`
      const other = { Todos: { userId: 1 } };
      export const props = { Plain: {} } satisfies Record<string, object>;
    `);

    expect([...keys]).toEqual(['Plain']);
  });

  test('fails on a spread or a missing props object', () => {
    expect(() => propsKeys('export const props = { ...more };')).toThrow(
      /not with a spread/,
    );
    expect(() => propsKeys('const props = {};')).toThrow(/has no/);
  });
});
