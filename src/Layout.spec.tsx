import { act, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { FLEX_ALIGN, Spacer, Stack } from './Layout';
import { type Spacing, ThemeProvider, createTheme } from './theme';

// The types only allow spacing tokens, but numbers in pixels work too.
const px = (value: number) => value as unknown as Spacing;

test('<Stack /> resolves margin and padding shorthands, axes, and side overrides', () => {
  const { container, rerender } = render(<Stack marginY="m">Content</Stack>);
  const stack = () => container.firstChild as HTMLElement;

  expect(stack().style.marginTop).not.toBe('');
  expect(stack().style.marginTop).toBe(stack().style.marginBottom);
  expect(stack().style.marginLeft).toBe('');

  rerender(
    <Stack marginY="m" marginTop="xl">
      Content
    </Stack>,
  );
  expect(stack().style.marginTop).not.toBe(stack().style.marginBottom);

  rerender(<Stack marginX={px(7)}>Content</Stack>);
  expect(stack().style.marginLeft).toBe('7px');
  expect(stack().style.marginRight).toBe('7px');

  rerender(<Stack margin={px(9)}>Content</Stack>);
  expect(stack().style.margin).toBe('9px');

  rerender(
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
  expect(stack().style.marginLeft).toBe('1px');
  expect(stack().style.marginRight).toBe('2px');
  expect(stack().style.marginTop).toBe('3px');
  expect(stack().style.marginBottom).toBe('4px');

  rerender(<Stack padding={px(8)}>Content</Stack>);
  expect(stack().style.padding).toBe('8px');

  rerender(
    <Stack paddingX={px(5)} paddingY={px(6)}>
      Content
    </Stack>,
  );
  expect(stack().style.paddingLeft).toBe('5px');
  expect(stack().style.paddingRight).toBe('5px');
  expect(stack().style.paddingTop).toBe('6px');
  expect(stack().style.paddingBottom).toBe('6px');

  rerender(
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
  expect(stack().style.paddingLeft).toBe('1px');
  expect(stack().style.paddingRight).toBe('2px');
  expect(stack().style.paddingTop).toBe('3px');
  expect(stack().style.paddingBottom).toBe('4px');

  // Side props win over shorthand, also when only the shorthand changes on rerender.
  rerender(
    <Stack padding={px(8)} paddingTop={px(1)} margin={px(8)} marginX={px(2)}>
      Content
    </Stack>,
  );
  expect(stack().style.paddingTop).toBe('1px');
  expect(stack().style.paddingBottom).toBe('8px');
  expect(stack().style.marginLeft).toBe('2px');
  expect(stack().style.marginTop).toBe('8px');

  rerender(
    <Stack padding={px(9)} paddingTop={px(1)} margin={px(9)} marginX={px(2)}>
      Content
    </Stack>,
  );
  expect(stack().style.paddingTop).toBe('1px');
  expect(stack().style.paddingBottom).toBe('9px');
  expect(stack().style.marginLeft).toBe('2px');
  expect(stack().style.marginTop).toBe('9px');
});

test('<Stack /> applies flex alignment, baseline, null alignment, and forwards element, className, and style', () => {
  expect(FLEX_ALIGN).toContain('baseline');

  const { container, rerender, unmount } = render(
    <Stack justifyContent="center" alignItems="flex-end" alignSelf="start">
      Content
    </Stack>,
  );
  const stack = () => container.firstChild as HTMLElement;
  expect(stack().style.justifyContent).toBe('center');
  expect(stack().style.alignItems).toBe('flex-end');
  expect(stack().style.alignSelf).toBe('start');

  rerender(
    <Stack horizontal alignItems="baseline">
      Content
    </Stack>,
  );
  expect(stack().style.alignItems).toBe('baseline');

  // Plain JavaScript users can pass null, which skips the defaults.
  rerender(
    <Stack justifyContent={null as any} alignItems={null as any}>
      Content
    </Stack>,
  );
  expect(stack().style.justifyContent).toBe('');
  expect(stack().style.alignItems).toBe('');
  unmount();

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
  const list = screen.getByRole('list', { name: 'List' });
  expect(list).toHaveClass('mine');
  expect(list.style.color).toBe('red');
  expect(list.style.padding).toBe('2px');
  expect(list.style.gap).toBe('4px');
});

test('<Stack /> supports inline, display, and responsive CSS values', () => {
  const { container } = render(
    <>
      <Stack
        padding={[px(1), px(2), px(3)]}
        justifyContent={['center', 'center', 'flex-end']}
        alignItems={['center', 'center', 'center']}
        horizontal={[false, true, true]}
        wrap={[true, false, false]}
        spacing={['s', 'xl', px(4)]}
      >
        Content
      </Stack>
      <Stack inline horizontal />
      <Stack inline={[false, true, true]} />
      <Stack inline style={{ width: 200 }} />
      <Stack display="none" />
      <Stack display={['none', 'flex', 'flex']} />
    </>,
  );
  const [
    responsive,
    inline,
    responsiveInline,
    styledInline,
    hidden,
    responsiveDisplay,
  ] = container.children as unknown as HTMLElement[];

  expect(responsive.style.paddingTop).toBe(
    'var(--dmk-bp-0, 1px) var(--dmk-bp-1, 2px) var(--dmk-bp-2, 3px)',
  );
  expect(responsive.style.justifyContent).toBe(
    'var(--dmk-bp-0, center) var(--dmk-bp-1, center) var(--dmk-bp-2, flex-end)',
  );
  // The same value everywhere needs no media queries.
  expect(responsive.style.alignItems).toBe('center');
  expect(responsive.style.flexDirection).toBe(
    'var(--dmk-bp-0, column) var(--dmk-bp-1, row) var(--dmk-bp-2, row)',
  );
  expect(responsive.style.flexWrap).toBe(
    'var(--dmk-bp-0, wrap) var(--dmk-bp-1, nowrap) var(--dmk-bp-2, nowrap)',
  );
  expect(responsive.style.gap).toBe(
    'var(--dmk-bp-0, var(--spacing-s)) var(--dmk-bp-1, var(--spacing-xl)) var(--dmk-bp-2, 4px)',
  );

  expect(inline.className).toMatch(/inline/);
  expect(responsiveInline.className).not.toMatch(/inline/);
  expect(responsiveInline.style.width).toBe(
    'var(--dmk-bp-0, 100%) var(--dmk-bp-1, fit-content) var(--dmk-bp-2, fit-content)',
  );
  // The caller's style still wins.
  expect(styledInline.style.width).toBe('200px');

  expect(hidden.style.display).toBe('none');
  expect(hidden).not.toHaveAttribute('display');
  expect(responsiveDisplay.style.display).toBe(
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

test('<Spacer /> supports token/pixel sizes, horizontal and responsive directions, and forwards HTML props', () => {
  const ref = { current: null as HTMLDivElement | null };
  const { container } = render(
    <>
      <Spacer />
      <Spacer height={12} />
      <Spacer horizontal height={[4, 8, 16]} />
      <Spacer horizontal={[false, true, true]} height={[4, 8, 16]} />
      <Spacer horizontal={[false, true, true]} height={10} />
      <Spacer
        ref={ref}
        className="mine"
        style={{ background: 'red' }}
        aria-hidden
        data-testid="spacer"
        height={12}
      />
      <Spacer
        horizontal={[false, true, true]}
        height={10}
        className="mine"
        style={{ background: 'red' }}
        data-testid="resp-spacer"
      />
    </>,
  );
  const [
    defaultSpacer,
    pixelSpacer,
    horizontalSpacer,
    responsiveDir,
    responsiveSingleHeight,
    propsSpacer,
    responsivePropsSpacer,
  ] = container.children as unknown as HTMLDivElement[];

  expect(defaultSpacer.style.height).not.toBe('');
  expect(defaultSpacer.style.width).toBe('');

  expect(pixelSpacer.style.height).toBe('12px');

  expect(horizontalSpacer.style.width).toBe(
    'var(--dmk-bp-0, 4px) var(--dmk-bp-1, 8px) var(--dmk-bp-2, 16px)',
  );
  expect(horizontalSpacer.style.height).toBe('');

  expect(responsiveDir.style.width).toBe(
    'var(--dmk-bp-0, auto) var(--dmk-bp-1, 8px) var(--dmk-bp-2, 16px)',
  );
  expect(responsiveDir.style.height).toBe(
    'var(--dmk-bp-0, 4px) var(--dmk-bp-1, auto) var(--dmk-bp-2, auto)',
  );

  expect(responsiveSingleHeight.style.width).toBe(
    'var(--dmk-bp-0, auto) var(--dmk-bp-1, 10px) var(--dmk-bp-2, 10px)',
  );

  expect(ref.current).toBe(propsSpacer);
  expect(propsSpacer).toHaveClass('mine');
  expect(propsSpacer).toHaveAttribute('aria-hidden', 'true');
  expect(propsSpacer).toHaveAttribute('data-testid', 'spacer');
  expect(propsSpacer.style.background).toBe('red');
  expect(propsSpacer.style.height).toBe('12px');
  expect(propsSpacer.style.flexShrink).toBe('0');

  expect(responsivePropsSpacer).toHaveClass('mine');
  expect(responsivePropsSpacer).toHaveAttribute('data-testid', 'resp-spacer');
  expect(responsivePropsSpacer.style.background).toBe('red');
  expect(responsivePropsSpacer.style.width).toBe(
    'var(--dmk-bp-0, auto) var(--dmk-bp-1, 10px) var(--dmk-bp-2, 10px)',
  );
});
