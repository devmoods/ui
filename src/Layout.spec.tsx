import { act, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { FLEX_ALIGN, Spacer, Stack } from './Layout';
import { type Spacing, ThemeProvider, createTheme } from './theme';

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

test('<Stack padding margin /> lets the side props win, also on rerender', () => {
  const { container, rerender } = render(
    <Stack padding={px(8)} paddingTop={px(1)} margin={px(8)} marginX={px(2)}>
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.paddingTop).toBe('1px');
  expect(stack.style.paddingBottom).toBe('8px');
  expect(stack.style.marginLeft).toBe('2px');
  expect(stack.style.marginTop).toBe('8px');

  // Only the shorthand changes.
  rerender(
    <Stack padding={px(9)} paddingTop={px(1)} margin={px(9)} marginX={px(2)}>
      Content
    </Stack>,
  );

  expect(stack.style.paddingTop).toBe('1px');
  expect(stack.style.paddingBottom).toBe('9px');
  expect(stack.style.marginLeft).toBe('2px');
  expect(stack.style.marginTop).toBe('9px');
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

test('<Stack /> lets CSS pick responsive values for the screen size', () => {
  const { container } = render(
    <Stack
      padding={[px(1), px(2), px(3)]}
      justifyContent={['center', 'center', 'flex-end']}
      alignItems={['center', 'center', 'center']}
      horizontal={[false, true, true]}
      wrap={[true, false, false]}
      spacing={['s', 'xl', px(4)]}
    >
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.paddingTop).toBe(
    'var(--dmk-bp-0, 1px) var(--dmk-bp-1, 2px) var(--dmk-bp-2, 3px)',
  );
  expect(stack.style.justifyContent).toBe(
    'var(--dmk-bp-0, center) var(--dmk-bp-1, center) var(--dmk-bp-2, flex-end)',
  );
  // The same value everywhere needs no media queries.
  expect(stack.style.alignItems).toBe('center');
  expect(stack.style.flexDirection).toBe(
    'var(--dmk-bp-0, column) var(--dmk-bp-1, row) var(--dmk-bp-2, row)',
  );
  expect(stack.style.flexWrap).toBe(
    'var(--dmk-bp-0, wrap) var(--dmk-bp-1, nowrap) var(--dmk-bp-2, nowrap)',
  );
  expect(stack.style.gap).toBe(
    'var(--dmk-bp-0, var(--spacing-s)) var(--dmk-bp-1, var(--spacing-xl)) var(--dmk-bp-2, 4px)',
  );
});

test('<Stack inline /> is only as wide as its content', () => {
  const { container } = render(
    <>
      <Stack inline horizontal />
      <Stack inline={[false, true, true]} />
      <Stack inline style={{ width: 200 }} />
    </>,
  );
  const [inline, responsive, styled] =
    container.children as unknown as HTMLElement[];

  expect(inline.className).toMatch(/inline/);
  expect(responsive.className).not.toMatch(/inline/);
  expect(responsive.style.width).toBe(
    'var(--dmk-bp-0, 100%) var(--dmk-bp-1, fit-content) var(--dmk-bp-2, fit-content)',
  );
  // The caller's style still wins.
  expect(styled.style.width).toBe('200px');
});

test('<Stack display /> sets the display, not an HTML attribute', () => {
  const { container } = render(
    <>
      <Stack display="none" />
      <Stack display={['none', 'flex', 'flex']} />
    </>,
  );
  const [hidden, responsive] = container.children as unknown as HTMLElement[];

  expect(hidden.style.display).toBe('none');
  expect(hidden).not.toHaveAttribute('display');
  expect(responsive.style.display).toBe(
    'var(--dmk-bp-0, none) var(--dmk-bp-1, flex) var(--dmk-bp-2, flex)',
  );
});

test('<Stack /> renders the same server HTML at every screen size', async () => {
  const stack = (
    <ThemeProvider theme={createTheme({})}>
      <Stack padding={['s', 'xl', 'xl']} horizontal={[false, true, true]}>
        Content
      </Stack>
    </ThemeProvider>
  );
  const html = renderToString(stack);

  expect(html).toContain('var(--dmk-bp-0, var(--spacing-s))');

  // The browser is a phone: only the first breakpoint matches.
  const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: query.endsWith('(min-width: 0px)'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );
  onTestFinished(() => matchMedia.mockRestore());

  const container = document.createElement('div');
  container.innerHTML = html;
  const onRecoverableError = vi.fn();
  await act(async () => {
    hydrateRoot(container, stack, { onRecoverableError });
  });

  expect(matchMedia).toHaveBeenCalled();
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container.innerHTML).toBe(html);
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
  expect(stack.style.gap).toBe('4px');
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

  expect(spacer.style.width).toBe(
    'var(--dmk-bp-0, 4px) var(--dmk-bp-1, 8px) var(--dmk-bp-2, 16px)',
  );
  expect(spacer.style.height).toBe('');
});

test('<Spacer horizontal /> can change direction with the screen size', () => {
  const { container } = render(
    <Spacer horizontal={[false, true, true]} height={[4, 8, 16]} />,
  );
  const spacer = container.firstChild as HTMLElement;

  expect(spacer.style.width).toBe(
    'var(--dmk-bp-0, auto) var(--dmk-bp-1, 8px) var(--dmk-bp-2, 16px)',
  );
  expect(spacer.style.height).toBe(
    'var(--dmk-bp-0, 4px) var(--dmk-bp-1, auto) var(--dmk-bp-2, auto)',
  );
});

test('<Spacer horizontal /> takes one height for every screen size', () => {
  const { container } = render(
    <Spacer horizontal={[false, true, true]} height={10} />,
  );
  const spacer = container.firstChild as HTMLElement;

  expect(spacer.style.width).toBe(
    'var(--dmk-bp-0, auto) var(--dmk-bp-1, 10px) var(--dmk-bp-2, 10px)',
  );
});

test('<Spacer /> passes HTML props, className, style and ref on', () => {
  const ref = { current: null as HTMLDivElement | null };
  const { container } = render(
    <Spacer
      ref={ref}
      className="mine"
      style={{ background: 'red' }}
      aria-hidden
      data-testid="spacer"
      height={12}
    />,
  );
  const spacer = container.firstChild as HTMLDivElement;

  expect(ref.current).toBe(spacer);
  expect(spacer).toHaveClass('mine');
  expect(spacer).toHaveAttribute('aria-hidden', 'true');
  expect(spacer).toHaveAttribute('data-testid', 'spacer');
  expect(spacer.style.background).toBe('red');
  expect(spacer.style.height).toBe('12px');
  expect(spacer.style.flexShrink).toBe('0');
});

test('<Spacer horizontal /> with a responsive direction keeps HTML props and style', () => {
  const { container } = render(
    <Spacer
      horizontal={[false, true, true]}
      height={10}
      className="mine"
      style={{ background: 'red' }}
      data-testid="spacer"
    />,
  );
  const spacer = container.firstChild as HTMLDivElement;

  expect(spacer).toHaveClass('mine');
  expect(spacer).toHaveAttribute('data-testid', 'spacer');
  expect(spacer.style.background).toBe('red');
  expect(spacer.style.width).toBe(
    'var(--dmk-bp-0, auto) var(--dmk-bp-1, 10px) var(--dmk-bp-2, 10px)',
  );
});

test('<Stack /> leaves out alignment set to null', () => {
  // Plain JavaScript users can pass null, which skips the defaults.
  const { container } = render(
    <Stack justifyContent={null as never} alignItems={null as never}>
      Content
    </Stack>,
  );
  const stack = container.firstChild as HTMLElement;

  expect(stack.style.justifyContent).toBe('');
  expect(stack.style.alignItems).toBe('');
});
