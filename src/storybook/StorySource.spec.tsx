import { render } from '@testing-library/react';

import {
  getStoryDescription,
  StoryDescription,
  StorySource,
} from './StorySource';

test('<StorySource />', () => {
  const source = `export function Basic() {
  const [count, setCount] = useState<number>(0);
  return <button type="button">{count}</button>;
}`;

  const { container } = render(<StorySource source={source} />);

  expect(container.querySelector('summary')).toHaveTextContent('View source');
  expect(container.querySelector('pre')?.textContent).toBe(source);
  expect(container.querySelector('pre .token.attr-name')).toHaveTextContent(
    'type',
  );
  expect(container.querySelector('pre .token.keyword')).toHaveTextContent(
    'export',
  );
});

test('getStoryDescription reads the JSDoc comment at the start', () => {
  expect(
    getStoryDescription(`/**
 * Remove right away and offer to undo.
 * The toast closes when \`action\` is clicked.
 */
export function WithUndo() {}`),
  ).toBe(
    'Remove right away and offer to undo. The toast closes when `action` is clicked.',
  );

  expect(getStoryDescription('/** One line. */\nexport function A() {}')).toBe(
    'One line.',
  );
  expect(getStoryDescription('/** */\nexport function A() {}')).toBe(undefined);
  expect(getStoryDescription('export function A() {\n  /** inside */\n}')).toBe(
    undefined,
  );
});

test('<StoryDescription /> shows text in backticks as code', () => {
  const { container } = render(
    <StoryDescription text="`as` and `ref` work, like on a link." />,
  );

  expect(container.querySelector('p')).toHaveTextContent(
    'as and ref work, like on a link.',
  );
  expect(
    [...container.querySelectorAll('code')].map((code) => code.textContent),
  ).toEqual(['as', 'ref']);
});
