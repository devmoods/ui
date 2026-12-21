import { getStoryInfo, storySourcePlugin } from './storySourcePlugin';

const code = `import { useState } from 'react';

export const category = 'forms';

function Helper() {
  return null;
}

/** Shows a counter. */
export function Basic() {
  const [count, setCount] = useState<number>(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}

export const Arrow = () => <Helper />;

export const Expression = function () {
  return null;
};
`;

test('finds the source of each exported story', () => {
  expect(getStoryInfo(code).sources).toEqual({
    Basic: `/** Shows a counter. */
export function Basic() {
  const [count, setCount] = useState<number>(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}`,
    Arrow: 'export const Arrow = () => <Helper />;',
    Expression: `export const Expression = function () {
  return null;
};`,
  });
});

test('uses only the exported category for the sidebar', () => {
  expect(getStoryInfo(code).category).toBe('forms');
  expect(
    getStoryInfo("// export const category = 'forms';").category,
  ).toBeNull();
  expect(getStoryInfo("const category = 'forms';").category).toBeNull();
});

test('adds the sources to stories files only', () => {
  const plugin = storySourcePlugin();
  const transform = plugin.transform as (
    code: string,
    id: string,
  ) => { code: string } | null;

  expect(transform(code, '/src/Button.tsx')).toBeNull();

  const result = transform(code, '/src/Button.stories.tsx');

  expect(result?.code.startsWith(code)).toBe(true);
  expect(result?.code).toContain(
    'export const storySources = {"Basic":"/** Shows a counter. */',
  );
});
