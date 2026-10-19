import { render, screen } from '@testing-library/react';

import { FLEX_ALIGN, Spacer, Stack } from './Layout';
import { type Spacing } from './theme';

// The types only allow spacing tokens, but numbers in pixels work too.
const px = (value: number) => value as unknown as Spacing;

test('<Stack marginY /> sets the top and bottom margin', () => {
  const { container } = render(<Stack marginY="m">Content</Stack>);
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.marginTop).not.toBe('');
  expect(stack.style.marginTop).toBe(stack.style.marginBottom);
  expect(stack.style.marginLeft).toBe('');
});

test('<Stack marginTop /> wins over marginY', () => {
  const { container } = render(
    <Stack marginY="m" marginTop="xl">
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.marginTop).not.toBe(stack.style.marginBottom);
});

test('<Stack /> sets each padding side', () => {
  const { container } = render(
    <Stack
      paddingX="s"
      paddingY="m"
      paddingLeft={px(1)}
      paddingRight={px(2)}
      paddingTop={px(3)}
      paddingBottom={px(4)}
    >
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.paddingLeft).toBe('1px');
  expect(stack.style.paddingRight).toBe('2px');
  expect(stack.style.paddingTop).toBe('3px');
  expect(stack.style.paddingBottom).toBe('4px');
});

test('<Stack paddingX paddingY /> sets padding on both sides', () => {
  const { container } = render(
    <Stack paddingX={px(5)} paddingY={px(6)}>
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.paddingLeft).toBe('5px');
  expect(stack.style.paddingRight).toBe('5px');
  expect(stack.style.paddingTop).toBe('6px');
  expect(stack.style.paddingBottom).toBe('6px');
});

test('<Stack padding /> sets padding on all sides', () => {
  const { container } = render(<Stack padding={px(8)}>Content</Stack>);
  expect((container.firstChild as HTMLElement).style.padding).toBe('8px');
});

test('<Stack /> sets each margin side', () => {
  const { container } = render(
    <Stack
      marginX={px(5)}
      marginLeft={px(1)}
      marginRight={px(2)}
      marginTop={px(3)}
      marginBottom={px(4)}
    >
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.marginLeft).toBe('1px');
  expect(stack.style.marginRight).toBe('2px');
  expect(stack.style.marginTop).toBe('3px');
  expect(stack.style.marginBottom).toBe('4px');
});

test('<Stack marginX /> sets the left and right margin', () => {
  const { container } = render(<Stack marginX={px(7)}>Content</Stack>);
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.marginLeft).toBe('7px');
  expect(stack.style.marginRight).toBe('7px');
});

test('<Stack margin /> sets margin on all sides', () => {
  const { container } = render(<Stack margin={px(9)}>Content</Stack>);
  expect((container.firstChild as HTMLElement).style.margin).toBe('9px');
});

test('<Stack /> sets the flex alignment', () => {
  const { container } = render(
    <Stack justifyContent="center" alignItems="flex-end" alignSelf="start">
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.justifyContent).toBe('center');
  expect(stack.style.alignItems).toBe('flex-end');
  expect(stack.style.alignSelf).toBe('start');
});

test('<Stack alignItems="baseline" /> lines up text on the baseline', () => {
  expect(FLEX_ALIGN).toContain('baseline');
  const { container } = render(
    <Stack horizontal alignItems="baseline">
      Content
    </Stack>,
  );

  expect((container.firstChild as HTMLElement).style.alignItems).toBe(
    'baseline',
  );
});

test('<Stack /> picks the value for the current screen size', () => {
  // Without a ThemeProvider the screen counts as desktop.
  const { container } = render(
    <Stack
      padding={[px(1), px(2), px(3)]}
      justifyContent={['center', 'center', 'flex-end']}
    >
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.padding).toBe('3px');
  expect(stack.style.justifyContent).toBe('flex-end');
});

test('<Stack /> keeps the user style, class name and element', () => {
  render(
    <Stack
      as="ul"
      horizontal
      wrap
      spacing={px(4)}
      className="mine"
      style={{ color: 'red' }}
      padding={px(2)}
      aria-label="List"
    >
      <li>One</li>
    </Stack>,
  );
  const stack = screen.getByRole('list', { name: 'List' });

  expect(stack).toHaveClass('mine');
  expect(stack.style.color).toBe('red');
  expect(stack.style.padding).toBe('2px');
});

test('<Spacer /> takes a height from the spacing tokens', () => {
  const { container } = render(<Spacer />);
  const spacer = container.firstChild as HTMLElement;

  expect(spacer.style.height).not.toBe('');
  expect(spacer.style.width).toBe('');
});

test('<Spacer height /> takes a number in pixels', () => {
  const { container } = render(<Spacer height={12} />);
  expect((container.firstChild as HTMLElement).style.height).toBe('12px');
});

test('<Spacer horizontal /> sets the width', () => {
  const { container } = render(<Spacer horizontal height={[4, 8, 16]} />);
  const spacer = container.firstChild as HTMLElement;

  expect(spacer.style.width).toBe('16px');
  expect(spacer.style.height).toBe('');
});

test('<Stack /> leaves out alignment set to null', () => {
  // Plain JavaScript users can pass null, which skips the defaults.
  const { container } = render(
    <Stack justifyContent={null as any} alignItems={null as any}>
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.justifyContent).toBe('');
  expect(stack.style.alignItems).toBe('');
});
