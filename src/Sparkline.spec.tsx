import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type KeyboardEvent } from 'react';

import { LocaleProvider } from './LocaleProvider';
import { Modal } from './Modal';
import { Popover } from './Popover';
import { Sparkline } from './Sparkline';
import { watchDialogEscape } from './testDialogEscape';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

function stubWidth(element: HTMLElement, width = 100) {
  element.getBoundingClientRect = () =>
    ({ left: 0, top: 50, width, height: 40 }) as DOMRect;
}

test('<Sparkline /> is an image with a label, and tells the last value', () => {
  render(
    <Sparkline
      data={[1, 3, 2]}
      labels={['Mon', 'Tue', 'Wed']}
      formatValue={(value) => `${value} km`}
      aria-label="Distance this week"
      className="custom"
    />,
  );

  const chart = screen.getByRole('img', { name: 'Distance this week' });

  expect(chart).toHaveClass('custom');
  expect(chart).toHaveAccessibleDescription('Wed: 2 km');
  expect(chart.querySelector('polyline')).toHaveAttribute(
    'points',
    '0,100 50,0 100,50',
  );
});

test('Escape dismisses the active point before a native dialog', async () => {
  const user = userEvent.setup();
  render(
    <dialog open>
      <Sparkline data={[10, 20]} aria-label="Chart" />
    </dialog>,
  );
  const { closed } = watchDialogEscape(screen.getByRole('dialog'));

  await user.tab();
  await user.keyboard('{ArrowLeft}{Escape}{Escape}');

  expect(closed).toEqual([false, true]);
});

test('Escape dismisses the active point before the Modal', async () => {
  const user = userEvent.setup();
  const onDismiss = vi.fn();
  render(
    <Modal title="Summary" onDismiss={onDismiss}>
      <Sparkline data={[10, 20]} aria-label="Chart" />
    </Modal>,
  );
  const chart = await screen.findByRole('img', { name: 'Chart' });
  await user.click(chart);
  await user.keyboard('{ArrowLeft}');

  expect(chart).toHaveAccessibleDescription('10');

  await user.keyboard('{Escape}');

  expect(chart).toHaveAccessibleDescription('20');
  expect(onDismiss).not.toHaveBeenCalled();

  await user.keyboard('{Escape}');

  expect(onDismiss).toHaveBeenCalledOnce();
});

test.each(['dialog', 'Modal', 'Popover'])(
  'Escape dismisses a hovered point before its %s with focus on a sibling',
  async (kind) => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const content = (
      <>
        <button type="button">Details</button>
        <Sparkline data={[10, 20]} aria-label="Chart" />
      </>
    );

    if (kind === 'Popover') {
      render(
        <Popover
          content={content}
          onOpenChange={(open) => !open && onDismiss()}
        >
          <button type="button">Summary</button>
        </Popover>,
      );
      await user.click(screen.getByRole('button', { name: 'Summary' }));
    } else if (kind === 'Modal') {
      render(
        <Modal title="Summary" onDismiss={onDismiss}>
          {content}
        </Modal>,
      );
    } else {
      render(<dialog open>{content}</dialog>);
    }

    const dialog = await screen.findByRole('dialog');
    const native = kind === 'dialog' ? watchDialogEscape(dialog) : null;
    const sibling = screen.getByText('Details');
    const chart = screen.getByRole('img');
    stubWidth(chart);

    await user.click(sibling);
    await user.hover(chart);

    expect(chart).toHaveAccessibleDescription('10');
    expect(sibling).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(chart).toHaveAccessibleDescription('20');
    expect(sibling).toHaveFocus();
    expect(onDismiss).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');

    if (native) {
      expect(native.closed).toEqual([false, true]);
    } else {
      expect(onDismiss).toHaveBeenCalledOnce();
    }
  },
);

test('a hovered point leaves a handled Escape and a nested dialog alone', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
    <dialog open>
      <button type="button" onKeyDown={(event) => event.preventDefault()}>
        Cancel
      </button>
      <Sparkline data={[10, 20]} aria-label="Chart" />
      <dialog open>
        <button type="button">Inside</button>
      </dialog>
    </dialog>,
  );
  const chart = screen.getByRole('img');
  stubWidth(chart);
  const { closed } = watchDialogEscape(screen.getAllByRole('dialog')[1]);

  await user.click(screen.getByText('Cancel'));
  await user.hover(chart);
  await user.keyboard('{Escape}');

  expect(chart).toHaveAccessibleDescription('10');

  await user.click(screen.getByText('Inside'));
  await user.hover(chart);
  await user.keyboard('{Escape}');

  expect(chart).toHaveAccessibleDescription('10');

  unmount();
  await user.keyboard('{Escape}');

  expect(closed).toEqual([false, true, true]);
});

test.each([{ isComposing: true }, { keyCode: 229 }])(
  'a hovered point leaves Escape to an input method: %o',
  async (composing) => {
    const user = userEvent.setup();
    render(
      <>
        <input />
        <Sparkline data={[10, 20]} aria-label="Chart" />
      </>,
    );
    const chart = screen.getByRole('img');
    stubWidth(chart);
    await user.hover(chart);

    expect(chart).toHaveAccessibleDescription('10');

    const input = screen.getByRole('textbox');

    // Not prevented, so the input method gets the key.
    expect(fireEvent.keyDown(input, { key: 'Escape', ...composing })).toBe(
      true,
    );
    expect(chart).toHaveAccessibleDescription('10');
  },
);

test('<Sparkline /> moves between values with the arrow keys', async () => {
  const user = userEvent.setup();
  render(<Sparkline data={[1, 3, 2]} aria-label="Chart" />);
  const chart = screen.getByRole('img');
  stubWidth(chart);

  await user.tab();

  expect(chart).toHaveFocus();

  await user.keyboard('{ArrowLeft}');

  expect(chart).toHaveAccessibleDescription('3');
  expect(document.querySelector('[aria-hidden] strong')).toHaveTextContent('3');

  await user.keyboard('{Home}');

  expect(chart).toHaveAccessibleDescription('1');

  await user.keyboard('{ArrowLeft}');

  expect(chart).toHaveAccessibleDescription('1');

  await user.keyboard('{End}');

  expect(chart).toHaveAccessibleDescription('2');

  await user.keyboard('{ArrowRight}');

  expect(chart).toHaveAccessibleDescription('2');

  await user.keyboard('{ArrowLeft}{Escape}');

  expect(chart).not.toHaveAttribute('data-active');

  await user.keyboard('{ArrowLeft}a');

  expect(chart).toHaveAttribute('data-active');

  await user.tab();

  expect(chart).not.toHaveAttribute('data-active');
});

test('<Sparkline /> shows the value under the pointer, and hides it on scroll', () => {
  render(
    <Sparkline
      data={[1, 3, 2]}
      labels={['Mon', 'Tue', 'Wed']}
      aria-label="Chart"
    />,
  );
  const chart = screen.getByRole('img');
  stubWidth(chart);

  fireEvent.pointerMove(chart, { clientX: 48 });

  expect(chart).toHaveAccessibleDescription('Tue: 3');

  const tooltip = document
    .querySelector('[data-edge], strong')!
    .closest('[aria-hidden]') as HTMLElement;

  expect(tooltip.style.left).toBe('50px');
  expect(tooltip.style.top).toBe('50px');
  expect(tooltip).toHaveTextContent('3Tue');

  fireEvent.pointerDown(chart, { clientX: 0 });

  expect(chart).toHaveAccessibleDescription('Mon: 1');
  expect(document.querySelector('[data-edge="start"]')).toBeInTheDocument();

  fireEvent.pointerMove(chart, { clientX: 200 });

  expect(chart).toHaveAccessibleDescription('Wed: 2');
  expect(document.querySelector('[data-edge="end"]')).toBeInTheDocument();

  fireEvent.scroll(window);

  expect(chart).not.toHaveAttribute('data-active');

  fireEvent.pointerMove(chart, { clientX: 0 });
  fireEvent(window, new Event('resize'));

  expect(chart).not.toHaveAttribute('data-active');

  fireEvent.pointerMove(chart, { clientX: 0 });
  fireEvent.pointerLeave(chart);

  expect(chart).not.toHaveAttribute('data-active');
});

test('<Sparkline variant="bar" /> highlights the current bar', () => {
  render(
    <Sparkline variant="bar" data={[2, 4]} height={60} aria-label="Bars" />,
  );
  const chart = screen.getByRole('img');
  stubWidth(chart, 0);

  const bars = chart.querySelectorAll('[aria-hidden] > div');

  expect(bars).toHaveLength(2);
  // Bars start at 0, so the first is half the height of the second.
  expect((bars[0] as HTMLElement).style.height).toBe('50%');
  expect(bars[1]).toHaveAttribute('data-current');
  expect(chart.style.height).toBe('60px');

  // With no width, the pointer points at the last bar.
  fireEvent.pointerMove(chart, { clientX: 10 });

  expect(bars[1]).toHaveAttribute('data-current');
});

const barBoxes = (chart: HTMLElement) =>
  [...chart.querySelectorAll<HTMLElement>('[aria-hidden] > div')].map((bar) => [
    Number(parseFloat(bar.style.top).toFixed(2)),
    Number(parseFloat(bar.style.height).toFixed(2)),
  ]);

test('<Sparkline variant="bar" /> draws bars up and down from zero', () => {
  const { rerender } = render(
    <Sparkline variant="bar" data={[-50, -10, 0, 20]} aria-label="Profit" />,
  );
  const chart = screen.getByRole('img');

  // Zero is 20 / 70 from the top. A loss goes down from it, a gain up, and
  // zero is a thin bar on the line.
  expect(barBoxes(chart)).toEqual([
    [28.57, 71.43],
    [28.57, 14.29],
    [26.57, 2],
    [0, 28.57],
  ]);

  const bars = chart.querySelectorAll('[aria-hidden] > div');

  expect(bars[0]).toHaveAttribute('data-negative');
  expect(bars[2]).not.toHaveAttribute('data-negative');

  // Only losses: zero is the top of the chart.
  rerender(<Sparkline variant="bar" data={[-3, -1, 0]} aria-label="Profit" />);

  expect(barBoxes(chart)).toEqual([
    [0, 100],
    [0, 33.33],
    [0, 2],
  ]);
});

test('<Sparkline /> keeps values outside min and max inside the chart', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <Sparkline data={[-5, 20]} min={0} max={10} aria-label="Chart" />,
  );
  const chart = screen.getByRole('img');

  expect(chart.querySelector('polyline')).toHaveAttribute(
    'points',
    '0,100 100,0',
  );
  expect(chart.querySelector('[style*="top"]')).toHaveStyle({ top: '0%' });
  // The text keeps the true value.
  expect(chart).toHaveAccessibleDescription('20');

  await user.tab();
  await user.keyboard('{Home}');

  expect(chart).toHaveAccessibleDescription('-5');
  expect(chart.querySelector('[style*="top"]')).toHaveStyle({ top: '100%' });

  rerender(
    <Sparkline
      variant="bar"
      data={[-5, 20, 5]}
      min={0}
      max={10}
      aria-label="Chart"
    />,
  );

  expect(barBoxes(chart)).toEqual([
    [98, 2],
    [0, 100],
    [50, 50],
  ]);

  // A scale above zero: bars start at the bottom.
  rerender(
    <Sparkline variant="bar" data={[15, 20]} min={10} aria-label="Chart" />,
  );

  expect(barBoxes(chart)).toEqual([
    [50, 50],
    [0, 100],
  ]);
});

test('<Sparkline /> with only min or max keeps all values on the far side at that edge', () => {
  const { rerender } = render(
    <Sparkline data={[1, 2]} min={10} aria-label="Chart" />,
  );
  const chart = screen.getByRole('img');

  // Both are below the floor, so both are at the bottom.
  expect(chart.querySelector('polyline')).toHaveAttribute(
    'points',
    '0,100 100,100',
  );
  expect(chart).toHaveAccessibleDescription('2');

  rerender(
    <Sparkline variant="bar" data={[1, 2]} min={10} aria-label="Chart" />,
  );

  expect(barBoxes(chart)).toEqual([
    [98, 2],
    [98, 2],
  ]);

  // Both are above the ceiling, so both are at the top.
  rerender(<Sparkline data={[11, 12]} max={10} aria-label="Chart" />);

  expect(chart.querySelector('polyline')).toHaveAttribute(
    'points',
    '0,0 100,0',
  );
  expect(chart).toHaveAccessibleDescription('12');

  // Small steps above the ceiling are no trend: both are at the top.
  rerender(<Sparkline data={[10.25, 10.75]} max={10} aria-label="Chart" />);

  expect(chart.querySelector('polyline')).toHaveAttribute(
    'points',
    '0,0 100,0',
  );
  expect(chart).toHaveAccessibleDescription('10.75');

  // Values and zero above the ceiling: only the thin bars at the top.
  rerender(
    <Sparkline variant="bar" data={[-9, -8]} max={-10} aria-label="Chart" />,
  );

  expect(barBoxes(chart)).toEqual([
    [0, 2],
    [0, 2],
  ]);
  expect(chart).toHaveAccessibleDescription('-8');
});

test('<Sparkline /> takes min and max, and handles one or no values', () => {
  const { rerender } = render(
    <Sparkline data={[5]} min={0} max={10} aria-label="One" />,
  );
  const one = screen.getByRole('img');

  expect(one.querySelector('polyline')).toHaveAttribute('points', '50,50');
  // One value is a dot in the middle, with no area around it.
  expect(one.querySelector('polygon')).toHaveAttribute(
    'points',
    '50,100 50,50 50,100',
  );
  expect(one.querySelector('[style*="top: 50%"]')).toBeInTheDocument();

  rerender(<Sparkline data={[4, 4]} aria-label="Flat" />);

  expect(screen.getByRole('img').querySelector('polyline')).toHaveAttribute(
    'points',
    '0,100 100,100',
  );

  rerender(<Sparkline data={[]} aria-label="Empty" style={{ width: 80 }} />);
  const empty = screen.getByRole('img', { name: 'Empty' });

  expect(empty.children).toHaveLength(0);
  expect(empty.style.width).toBe('80px');
});

test.each([[[1, 3]], [[]]])(
  '<Sparkline data={%j} /> passes ref, id, data and aria props to the chart',
  (data) => {
    const ref = createRef<HTMLDivElement>();
    render(
      <>
        <p id="note">Updated today</p>
        <Sparkline
          ref={ref}
          data={data}
          aria-label="Sales"
          aria-describedby="note"
          id="sales"
          data-testid="sales"
          title="Sales"
          className="custom"
          style={{ color: 'red' }}
        />
      </>,
    );

    const chart = screen.getByRole('img', { name: 'Sales' });

    expect(ref.current).toBe(chart);
    expect(chart).toHaveAttribute('id', 'sales');
    expect(chart).toHaveAttribute('data-testid', 'sales');
    expect(chart).toHaveAttribute('title', 'Sales');
    expect(chart).toHaveClass('custom');
    expect(chart).toHaveStyle({ color: 'rgb(255, 0, 0)' });
    expect(chart).toHaveAccessibleDescription(
      data.length > 0 ? 'Updated today 3' : 'Updated today',
    );
  },
);

test('<Sparkline /> calls the handlers from the props, and keeps its own', async () => {
  const user = userEvent.setup();
  const onKeyDown = vi.fn((e: KeyboardEvent) => {
    if (e.key === 'Home') {
      e.preventDefault();
    }
  });
  const onPointerMove = vi.fn();
  const onBlur = vi.fn();
  render(
    <Sparkline
      data={[1, 3, 2]}
      aria-label="Chart"
      onKeyDown={onKeyDown}
      onPointerMove={onPointerMove}
      onBlur={onBlur}
    />,
  );
  const chart = screen.getByRole('img');
  stubWidth(chart);

  await user.tab();
  await user.keyboard('{ArrowLeft}');

  expect(onKeyDown).toHaveBeenCalledTimes(1);
  expect(chart).toHaveAccessibleDescription('3');

  // The app handled Home, so the chart does not move.
  await user.keyboard('{Home}');

  expect(chart).toHaveAccessibleDescription('3');

  fireEvent.pointerMove(chart, { clientX: 0 });

  expect(onPointerMove).toHaveBeenCalledTimes(1);
  expect(chart).toHaveAccessibleDescription('1');

  await user.tab();

  expect(onBlur).toHaveBeenCalledTimes(1);
  expect(chart).not.toHaveAttribute('data-active');
});

test('<Sparkline /> only announces values while the user moves between them', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <Sparkline data={[1, 3]} labels={['Mon', 'Tue']} aria-label="Chart" />,
  );
  const chart = screen.getByRole('img');
  stubWidth(chart);
  const live = () => document.querySelectorAll('[aria-live]');

  // New data from a dashboard that polls is not read out loud.
  expect(live()).toHaveLength(1);
  expect(live()[0]).toBeEmptyDOMElement();

  rerender(
    <Sparkline
      data={[1, 3, 5]}
      labels={['Mon', 'Tue', 'Wed']}
      aria-label="Chart"
    />,
  );

  expect(live()[0]).toBeEmptyDOMElement();
  expect(chart).toHaveAccessibleDescription('Wed: 5');

  await user.tab();
  await user.keyboard('{ArrowLeft}');

  expect(live()[0]).toHaveTextContent('Tue: 3');
  expect(chart).toHaveAccessibleDescription('Tue: 3');

  await user.keyboard('{Escape}');

  expect(live()[0]).toBeEmptyDOMElement();
});

test('<Sparkline /> shows the last value when the data gets shorter', async () => {
  const user = userEvent.setup();
  const formatValue = (value: number) => value.toFixed(1);
  const { rerender } = render(
    <Sparkline data={[1, 3, 2]} formatValue={formatValue} aria-label="Chart" />,
  );
  const chart = screen.getByRole('img');
  stubWidth(chart);

  await user.tab();
  await user.keyboard('{End}');
  rerender(
    <Sparkline data={[5, 4]} formatValue={formatValue} aria-label="Chart" />,
  );

  expect(chart).toHaveAccessibleDescription('4.0');

  await user.keyboard('{ArrowLeft}');

  expect(chart).toHaveAccessibleDescription('5.0');
});

test('<Sparkline /> leaves out values that are not numbers', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <Sparkline
      data={[1, NaN, 3, Infinity]}
      labels={['Mon', 'Tue', 'Wed', 'Thu']}
      aria-label="Chart"
    />,
  );
  const chart = screen.getByRole('img');
  stubWidth(chart);

  // The scale is made from 1 and 3, and the line joins the points around
  // the missing ones.
  expect(chart.querySelector('polyline')).toHaveAttribute(
    'points',
    '0,100 66.66666666666666,0',
  );
  // The area ends below the last point, not at the right edge.
  expect(chart.querySelector('polygon')).toHaveAttribute(
    'points',
    '0,100 0,100 66.66666666666666,0 66.66666666666666,100',
  );
  expect(chart).toHaveAccessibleDescription('Thu: No value');
  expect(chart.querySelector('[style*="top"]')).not.toBeInTheDocument();

  await user.tab();
  await user.keyboard('{Home}{ArrowRight}');

  expect(chart).toHaveAccessibleDescription('Tue: No value');
  expect(document.querySelector('[aria-hidden] strong')).toHaveTextContent(
    'No value',
  );

  await user.keyboard('{ArrowRight}');

  expect(chart).toHaveAccessibleDescription('Wed: 3');

  rerender(<Sparkline variant="bar" data={[2, NaN, 4]} aria-label="Chart" />);
  const bars = chart.querySelectorAll<HTMLElement>('[aria-hidden] > div');

  expect([...bars].map((bar) => bar.style.height)).toEqual([
    '50%',
    '0px',
    '100%',
  ]);

  rerender(<Sparkline data={[NaN, 1, 3]} aria-label="Chart" />);

  expect(chart.querySelector('polygon')).toHaveAttribute(
    'points',
    '50,100 50,100 100,0 100,100',
  );

  rerender(<Sparkline data={[NaN, NaN]} aria-label="Chart" />);

  expect(chart.querySelector('polyline')).toHaveAttribute('points', '');
  expect(chart.querySelector('polygon')).not.toBeInTheDocument();
});

test.each([
  // Intl puts a no-break space between the groups.
  ['nb-NO', 1234.5, '1\u00a0234,5'],
  [undefined, 1234.5, '1,234.5'],
  // All the digits, not only 3.
  ['nb-NO', 0.00012, '0,00012'],
  ['nb-NO', 1.23456, '1,23456'],
])(
  '<Sparkline /> shows the value as %s writes it (%s)',
  (locale, last, value) => {
    render(
      <LocaleProvider locale={locale}>
        <Sparkline data={[1, last]} aria-label="Sales" />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('img', { name: 'Sales' }),
    ).toHaveAccessibleDescription(value);
  },
);

test('<Sparkline /> portals its tooltip into a native <dialog> and keeps ThemeScope and lang', () => {
  const darkTheme = createTheme({ colors: { surface: '#06131c' } });
  render(
    <dialog open>
      <div lang="nb">
        <ThemeScope theme={darkTheme}>
          <Sparkline
            data={[1, 3, 2]}
            labels={['Mon', 'Tue', 'Wed']}
            aria-label="Sales"
          />
        </ThemeScope>
      </div>
    </dialog>,
  );
  const dialog = document.querySelector('dialog')!;
  const chart = screen.getByRole('img', { name: 'Sales' });
  stubWidth(chart);

  fireEvent.pointerMove(chart, { clientX: 50 });

  const tooltip = screen.getByText('Tue').parentElement!;

  expect(dialog.contains(tooltip)).toBe(true);
  expect(chart.contains(tooltip)).toBe(false);
  expect(tooltip).toHaveAttribute('lang', 'nb');
  expect(tooltip.style.getPropertyValue('--colors-surface')).toBe('#06131c');
});

test('an empty chart keeps the pointer and keyboard handlers of the app', async () => {
  const user = userEvent.setup();
  const handlers = {
    onPointerMove: vi.fn(),
    onPointerDown: vi.fn(),
    onPointerLeave: vi.fn(),
    onKeyDown: vi.fn(),
    onBlur: vi.fn(),
  };
  render(<Sparkline data={[]} aria-label="Loading" {...handlers} />);
  const chart = screen.getByRole('img');
  // An app can make its loading placeholder focusable via a ref.
  chart.tabIndex = 0;

  await user.click(chart);
  await user.unhover(chart);
  await user.keyboard('{ArrowLeft}');
  await user.tab();

  for (const handler of Object.values(handlers)) {
    expect(handler).toHaveBeenCalled();
  }
});

test('emptying the chart dismisses the active point until the next interaction', async () => {
  const user = userEvent.setup();
  const chart = (data: number[]) => (
    <Sparkline data={data} aria-label="Scores" />
  );
  const { rerender } = render(chart([1, 2]));
  await user.tab();
  await user.keyboard('{Home}');

  expect(screen.getByRole('img')).toHaveAccessibleDescription('1');

  rerender(chart([]));
  rerender(chart([3, 4]));

  expect(screen.getByRole('img')).toHaveAccessibleDescription('4');
});
