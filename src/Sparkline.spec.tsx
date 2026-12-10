import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type KeyboardEvent } from 'react';

import { LocaleProvider } from './LocaleProvider';
import { Sparkline } from './Sparkline';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

function stubWidth(element: HTMLElement, width = 100) {
  element.getBoundingClientRect = () =>
    ({ left: 0, top: 50, width, height: 40 }) as DOMRect;
}

test('<Sparkline /> renders line geometry, min/max, single/flat/empty data, and forwards HTML props', () => {
  const first = render(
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
  first.unmount();

  const second = render(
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

  second.rerender(<Sparkline data={[4, 4]} aria-label="Flat" />);
  expect(screen.getByRole('img').querySelector('polyline')).toHaveAttribute(
    'points',
    '0,100 100,100',
  );

  second.rerender(
    <Sparkline data={[]} aria-label="Empty" style={{ width: 80 }} />,
  );
  const empty = screen.getByRole('img', { name: 'Empty' });
  expect(empty.children).toHaveLength(0);
  expect(empty.style.width).toBe('80px');
  second.unmount();

  // Forwards ref, id, data, style, and aria-describedby for both populated and empty data.
  for (const data of [[1, 3], []] as number[][]) {
    const ref = createRef<HTMLDivElement>();
    const { unmount } = render(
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
    const sales = screen.getByRole('img', { name: 'Sales' });
    expect(ref.current, JSON.stringify(data)).toBe(sales);
    expect(sales).toHaveAttribute('id', 'sales');
    expect(sales).toHaveAttribute('data-testid', 'sales');
    expect(sales).toHaveAttribute('title', 'Sales');
    expect(sales).toHaveClass('custom');
    expect(sales).toHaveStyle({ color: 'rgb(255, 0, 0)' });
    expect(sales, JSON.stringify(data)).toHaveAccessibleDescription(
      data.length > 0 ? 'Updated today 3' : 'Updated today',
    );
    unmount();
  }
});

test('<Sparkline /> navigates with keyboard, announces via live region only when active, and clamps shorter data', async () => {
  const user = userEvent.setup();
  const first = render(<Sparkline data={[1, 3, 2]} aria-label="Chart" />);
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
  first.unmount();

  // Live region stays quiet on background data polls and announces only while navigating.
  const second = render(
    <Sparkline data={[1, 3]} labels={['Mon', 'Tue']} aria-label="Chart" />,
  );
  const liveChart = screen.getByRole('img');
  stubWidth(liveChart);
  const live = () => document.querySelectorAll('[aria-live]');

  expect(live()).toHaveLength(1);
  expect(live()[0]).toBeEmptyDOMElement();
  second.rerender(
    <Sparkline
      data={[1, 3, 5]}
      labels={['Mon', 'Tue', 'Wed']}
      aria-label="Chart"
    />,
  );
  expect(live()[0]).toBeEmptyDOMElement();
  expect(liveChart).toHaveAccessibleDescription('Wed: 5');

  await user.tab();
  await user.keyboard('{ArrowLeft}');
  expect(live()[0]).toHaveTextContent('Tue: 3');
  expect(liveChart).toHaveAccessibleDescription('Tue: 3');

  await user.keyboard('{Escape}');
  expect(live()[0]).toBeEmptyDOMElement();
  second.unmount();

  // Shows the last value when the data gets shorter while focused on the end.
  const formatValue = (value: number) => value.toFixed(1);
  const third = render(
    <Sparkline data={[1, 3, 2]} formatValue={formatValue} aria-label="Chart" />,
  );
  const shortChart = screen.getByRole('img');
  stubWidth(shortChart);

  await user.tab();
  await user.keyboard('{End}');
  third.rerender(
    <Sparkline data={[5, 4]} formatValue={formatValue} aria-label="Chart" />,
  );
  expect(shortChart).toHaveAccessibleDescription('4.0');
  await user.keyboard('{ArrowLeft}');
  expect(shortChart).toHaveAccessibleDescription('5.0');
});

test('<Sparkline /> calls custom event handlers and respects defaultPrevented', async () => {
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

test('<Sparkline /> tracks pointer, dismisses on scroll/resize/leave, and supports bar variant', () => {
  const first = render(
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
  first.unmount();

  // Bar variant highlights current bar and falls back to last bar when width is 0.
  render(
    <Sparkline variant="bar" data={[2, 4]} height={60} aria-label="Bars" />,
  );
  const barChart = screen.getByRole('img');
  stubWidth(barChart, 0);

  const bars = barChart.querySelectorAll('[aria-hidden] > div');
  expect(bars).toHaveLength(2);
  // Bars start at 0, so the first is half the height of the second.
  expect((bars[0] as HTMLElement).style.height).toBe('50%');
  expect(bars[1]).toHaveAttribute('data-current');
  expect(barChart.style.height).toBe('60px');

  fireEvent.pointerMove(barChart, { clientX: 10 });
  expect(bars[1]).toHaveAttribute('data-current');
});

test('<Sparkline /> leaves out non-finite values in line and bar charts', async () => {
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

test('<Sparkline /> formats values per locale and portals tooltip into <dialog> with ThemeScope and lang', () => {
  const cases = [
    // Intl puts a no-break space between the groups.
    ['nb-NO', 1234.5, '1\u00a0234,5'],
    [undefined, 1234.5, '1,234.5'],
    // All the digits, not only 3.
    ['nb-NO', 0.00012, '0,00012'],
    ['nb-NO', 1.23456, '1,23456'],
  ] as const;

  for (const [locale, last, value] of cases) {
    const { unmount } = render(
      <LocaleProvider locale={locale}>
        <Sparkline data={[1, last]} aria-label="Sales" />
      </LocaleProvider>,
    );
    expect(
      screen.getByRole('img', { name: 'Sales' }),
      `${locale ?? 'default'}: ${last}`,
    ).toHaveAccessibleDescription(value);
    unmount();
  }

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
