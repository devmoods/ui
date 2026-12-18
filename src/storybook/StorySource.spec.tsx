import { fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  getStoryDescription,
  StoryDescription,
  StorySource,
} from './StorySource';

const source = `export function Basic() {
  const [count, setCount] = useState<number>(0);
  return <button type="button">{count}</button>;
}`;

test('<StorySource /> highlights the code when it is opened', async () => {
  const user = userEvent.setup();
  const { container } = render(<StorySource source={source} />);

  // Closed: plain text, so a page with many stories stays small and fast.
  expect(container.querySelector('summary')).toHaveTextContent('View source');
  expect(container.querySelector('pre')?.textContent).toBe(source);
  expect(container.querySelector('pre .token')).toBeNull();

  await user.click(container.querySelector('summary')!);

  expect(container.querySelector('details')).toHaveProperty('open', true);
  expect(container.querySelector('pre')?.textContent).toBe(source);
  expect(container.querySelector('pre .token.attr-name')).toHaveTextContent(
    'type',
  );
  expect(container.querySelector('pre .token.keyword')).toHaveTextContent(
    'export',
  );
});

test('<StorySource /> keeps the plain text when find in page opens it', () => {
  const { container } = render(<StorySource source={source} />);
  const details = container.querySelector('details')!;
  const pre = container.querySelector('pre')!;
  const text = pre.firstChild;

  // Find in page and text fragment links open the block without a click.
  // The text node the browser marked must stay, so the mark stays visible.
  details.open = true;
  fireEvent(details, new Event('toggle'));

  expect(container.querySelector('pre')).toBe(pre);
  expect(pre.firstChild).toBe(text);
  expect(pre.querySelector('.token')).toBeNull();
  // A scrollable code block can be reached with the keyboard.
  expect(pre).toHaveAttribute('tabindex', '0');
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
