import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode, useRef, useState } from 'react';

import { Calendar, DateRangeCalendar } from './Calendar';
import { DatePicker } from './DatePicker';
import { dayName } from './testDayName';
import { useSwipeToClose } from './useSwipeToClose';

const value = new Date(2026, 9, 17);

let now = 0;
beforeEach(() => {
  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  // The days slide into place, and the month changes after a timeout.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const grid = () => screen.getByRole('grid');
const monthName = () => grid().getAttribute('aria-labelledby')!;
const shownMonth = () => document.getElementById(monthName())!.textContent;
// The element with the days that follows the finger.
const track = () => grid().children[1].firstElementChild as HTMLElement;
const neighbors = () => grid().querySelectorAll('[inert]');

interface PointerOptions {
  pointerType?: string;
  pointerId?: number;
  isPrimary?: boolean;
}

const down = (
  x: number,
  y = 100,
  {
    pointerType = 'touch',
    pointerId = 1,
    isPrimary = true,
  }: PointerOptions = {},
) =>
  fireEvent.pointerDown(grid(), {
    pointerId,
    pointerType,
    isPrimary,
    clientX: x,
    clientY: y,
  });

const move = (x: number, y = 100, pointerId = 1) =>
  fireEvent.pointerMove(grid(), { pointerId, clientX: x, clientY: y });

const up = (pointerId = 1) => fireEvent.pointerUp(grid(), { pointerId });

// A slow drag from `from` to `to`, 10px per step and 50ms between steps,
// so it is not a flick.
function drag(from: number, to: number, options?: PointerOptions) {
  down(from, 100, options);
  const step = from < to ? 10 : -10;
  for (let x = from + step; step > 0 ? x <= to : x >= to; x += step) {
    now += 50;
    move(x, 100, options?.pointerId);
  }
}

// Longer than the slide. Not all timers: the calendar waits for the next day.
const settle = () =>
  act(() => {
    vi.advanceTimersByTime(400);
  });

function SwipeablePanel({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const handlers = useSwipeToClose({ enabled: true, onClose, panelRef });
  return (
    <div ref={panelRef} {...handlers}>
      {children}
    </div>
  );
}

test('<Calendar /> swipes left and right to change months and scales threshold to grid width', () => {
  const onChange = vi.fn();
  const basic = render(<Calendar value={value} onChange={onChange} />);

  // Swipe left -> next month, with hidden inert neighbors peeking in.
  drag(250, 100);
  expect(track().style.transform).toBe('translateX(-150px)');
  expect(track().style.transition).toBe('none');
  expect(neighbors()).toHaveLength(2);
  for (const neighbor of neighbors()) {
    expect(neighbor).toHaveAttribute('aria-hidden', 'true');
  }
  expect(
    screen.getAllByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  ).toHaveLength(1);

  up();
  expect(track().style.transform).toBe('translateX(-316px)');
  expect(track().style.transition).toMatch(/^transform \d+ms/);
  expect(shownMonth()).toBe('October 2026');

  settle();
  expect(shownMonth()).toBe('November 2026');
  expect(track().getAttribute('style')).toBeFalsy();
  expect(neighbors()).toHaveLength(0);
  expect(onChange).not.toHaveBeenCalled();

  // Swipe right -> previous month (back to October, then September).
  drag(50, 200);
  up();
  settle();
  drag(50, 200);
  up();
  settle();
  expect(shownMonth()).toBe('September 2026');
  basic.unmount();

  // Uses the actual width of the days grid to decide the threshold.
  const wide = render(<Calendar value={value} />);
  Object.defineProperty(grid().children[1], 'offsetWidth', { value: 600 });

  // 100px is a quarter of the fallback width, but not of 600px.
  drag(300, 200);
  up();
  settle();
  expect(shownMonth()).toBe('October 2026');

  drag(400, 200);
  up();
  expect(track().style.transform).toBe('translateX(-616px)');
  settle();
  expect(shownMonth()).toBe('November 2026');
  wide.unmount();
});

test('<Calendar /> decides month changes from drag distance, flick speed, and direction reversal', () => {
  render(<Calendar value={value} />);

  // Short, slow drag springs back.
  drag(200, 150);
  up();
  expect(track().style.transform).toBe('translateX(0px)');
  settle();
  expect(shownMonth()).toBe('October 2026');
  expect(track().getAttribute('style')).toBeFalsy();
  expect(neighbors()).toHaveLength(0);

  // Flick that pauses before release stays on the month.
  down(200);
  now += 10;
  move(185);
  now += 10;
  move(170);
  now += 500;
  up();
  settle();
  expect(shownMonth()).toBe('October 2026');

  // Reversing the finger at the end stays on the month.
  drag(250, 100);
  now += 10;
  move(140);
  up();
  settle();
  expect(shownMonth()).toBe('October 2026');

  // Short, fast flick changes month.
  down(200);
  now += 10;
  move(185);
  now += 10;
  move(170);
  up();
  settle();
  expect(shownMonth()).toBe('November 2026');
});

test('<Calendar /> ignores vertical, tiny, mouse, secondary, prevented, and other-pointer moves', () => {
  const view = render(<Calendar value={value} />);

  // Vertical move is left to browser scroll.
  down(100, 100);
  move(105, 130);
  move(250, 130);
  up();
  settle();
  expect(track().getAttribute('style')).toBeFalsy();
  expect(shownMonth()).toBe('October 2026');

  // Tiny move below direction threshold does nothing.
  down(100);
  move(95);
  expect(track().getAttribute('style')).toBeFalsy();
  up();
  settle();
  expect(shownMonth()).toBe('October 2026');

  // Mouse and secondary fingers do not swipe.
  for (const [label, options] of [
    ['mouse', { pointerType: 'mouse' }],
    ['second finger', { isPrimary: false }],
  ] as const) {
    drag(250, 100, options);
    up();
    settle();
    expect(track().getAttribute('style'), label).toBeFalsy();
    expect(shownMonth(), label).toBe('October 2026');
  }

  // Ignores moves, up, and cancel from another pointer during an active swipe.
  drag(250, 100);
  move(0, 100, 2);
  up(2);
  fireEvent.pointerCancel(grid(), { pointerId: 2 });
  expect(track().style.transform).toBe('translateX(-150px)');
  up();
  settle();
  expect(shownMonth()).toBe('November 2026');
  view.unmount();

  // Does not swipe when pointerdown was already prevented.
  const prevented = render(
    <div onPointerDownCapture={(event) => event.preventDefault()}>
      <Calendar value={value} />
    </div>,
  );
  drag(250, 100);
  up();
  settle();
  expect(shownMonth()).toBe('October 2026');
  prevented.unmount();
});

test('<Calendar /> coordinates with a swipe-to-close panel and handles cancel, rapid swipes, reduced motion, and unmount', () => {
  // Keeps its swipes from a parent swipe-to-close panel and lets it release touchmove.
  const onClose = vi.fn();
  const inPanel = render(
    <SwipeablePanel onClose={onClose}>
      <Calendar value={value} />
    </SwipeablePanel>,
  );
  // First small move is seen by the panel before the calendar claims it.
  down(200);
  move(195);
  move(150);
  up();
  settle();
  const touchMove = new Event('touchmove', { cancelable: true });
  document.dispatchEvent(touchMove);
  expect(touchMove.defaultPrevented).toBe(false);

  // Two rapid swipes (second starts while first still slides) advance two months without closing panel.
  inPanel.unmount();
  const rapid = render(
    <SwipeablePanel onClose={onClose}>
      <Calendar value={value} />
    </SwipeablePanel>,
  );
  drag(250, 100);
  up();
  drag(250, 100);
  expect(shownMonth()).toBe('November 2026');
  expect(track().style.transform).toBe('translateX(-150px)');
  up();
  settle();
  expect(shownMonth()).toBe('December 2026');
  expect(onClose).not.toHaveBeenCalled();
  rapid.unmount();

  // Browser cancel springs back; cancel without a swipe does nothing.
  const cancelView = render(<Calendar value={value} />);
  drag(250, 100);
  fireEvent.pointerCancel(grid(), { pointerId: 1 });
  expect(track().style.transform).toBe('translateX(0px)');
  settle();
  expect(shownMonth()).toBe('October 2026');
  expect(track().getAttribute('style')).toBeFalsy();

  down(100);
  fireEvent.pointerCancel(grid(), { pointerId: 1 });
  expect(track().getAttribute('style')).toBeFalsy();

  // Unmounting mid-slide clears pending timers.
  drag(250, 100);
  up();
  cancelView.unmount();
  expect(vi.getTimerCount()).toBe(0);

  // Reduced motion switches months immediately without animating.
  const matchMedia = window.matchMedia;
  onTestFinished(() => {
    window.matchMedia = matchMedia;
  });
  window.matchMedia = (query) =>
    ({ matches: query.includes('reduce') }) as MediaQueryList;
  const reduced = render(<Calendar value={value} />);
  drag(250, 100);
  up();
  expect(shownMonth()).toBe('November 2026');
  expect(track().getAttribute('style')).toBeFalsy();
  reduced.unmount();
});

test('<Calendar /> suppresses pointer clicks from swipes without blocking taps, post-cancel, or keyboard clicks', async () => {
  const onChange = vi.fn();
  const view = render(<Calendar value={value} onChange={onChange} />);
  const day = (name: string) =>
    screen.getByRole('gridcell', { name: dayName(name) });

  // Trailing click from a swipe (detail: 1) does not pick the day.
  drag(150, 50);
  up();
  fireEvent.click(day('Wednesday, October 14, 2026'), { detail: 1 });
  expect(onChange).not.toHaveBeenCalled();

  // A tap while the days slide finishes the slide and picks nothing.
  down(100);
  up();
  expect(shownMonth()).toBe('November 2026');
  fireEvent.click(day('Saturday, November 14, 2026'), { detail: 1 });
  expect(onChange).not.toHaveBeenCalled();

  // Keyboard/screen-reader click (detail: 0) works after both a spring-back and a month change.
  drag(150, 120);
  up();
  settle();
  expect(shownMonth()).toBe('November 2026');
  fireEvent.click(day('Saturday, November 14, 2026'));
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 10, 14));

  drag(50, 200);
  up();
  settle();
  expect(shownMonth()).toBe('October 2026');
  fireEvent.click(day('Wednesday, October 14, 2026'));
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 14));

  // A later normal tap and a click after a canceled swipe both pick the day.
  drag(250, 100);
  fireEvent.pointerCancel(grid(), { pointerId: 1 });
  settle();

  vi.useRealTimers();
  await userEvent.click(day('Thursday, October 15, 2026'));
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 15));
  view.unmount();
});

test('<Calendar /> respects minDate and maxDate bounds with rubber-band stretch', () => {
  const atMax = render(
    <Calendar value={value} maxDate={new Date(2026, 9, 31)} />,
  );
  drag(250, 50);
  expect(neighbors()).toHaveLength(1);
  const offset = Number(/-?[\d.]+/.exec(track().style.transform)![0]);
  expect(offset).toBeLessThan(0);
  expect(offset).toBeGreaterThan(-60);
  up();
  settle();
  expect(shownMonth()).toBe('October 2026');
  atMax.unmount();

  const atMin = render(
    <Calendar value={value} minDate={new Date(2026, 9, 1)} />,
  );
  drag(50, 250);
  expect(neighbors()).toHaveLength(1);
  up();
  settle();
  expect(shownMonth()).toBe('October 2026');
  atMin.unmount();
});

test('<Calendar /> manages focus on month change and updates when value changes mid-slide', () => {
  // Moves focus to the new month when focus is inside the days grid.
  const inside = render(<Calendar value={value} />);
  const day = screen.getByRole('gridcell', {
    name: dayName('Saturday, October 17, 2026'),
  });
  act(() => day.focus());
  drag(250, 100);
  up();
  settle();
  expect(
    screen.getByRole('gridcell', {
      name: dayName('Tuesday, November 17, 2026'),
    }),
  ).toHaveFocus();
  inside.unmount();

  // Leaves focus alone when it is outside the days grid.
  const outside = render(
    <>
      <input aria-label="Before" />
      <Calendar value={value} />
    </>,
  );
  act(() => screen.getByLabelText('Before').focus());
  drag(250, 100);
  up();
  settle();
  expect(screen.getByLabelText('Before')).toHaveFocus();
  outside.unmount();

  // Shows a date set from outside while the days are still sliding.
  const variants: Array<[string, (date: Date) => ReactNode]> = [
    ['Calendar', (date) => <Calendar value={date} />],
    [
      'DateRangeCalendar',
      (date) => <DateRangeCalendar value={{ start: date, end: null }} />,
    ],
  ];
  for (const [label, ui] of variants) {
    const { rerender, unmount } = render(ui(value));
    drag(250, 100);
    up();
    rerender(ui(new Date(2026, 5, 15)));
    expect(shownMonth(), `${label}: immediate`).toBe('June 2026');
    settle();
    expect(shownMonth(), `${label}: after settle`).toBe('June 2026');
    expect(track().getAttribute('style'), `${label}: style`).toBeFalsy();
    expect(neighbors(), `${label}: neighbors`).toHaveLength(0);
    unmount();
  }
});

test('<DateRangeCalendar /> swipes months, moves focus, and respects date bounds', () => {
  const onChange = vi.fn();
  const unbounded = render(
    <DateRangeCalendar
      value={{ start: value, end: null }}
      onChange={onChange}
    />,
  );
  act(() =>
    screen
      .getByRole('gridcell', { name: dayName('Saturday, October 17, 2026') })
      .focus(),
  );

  // Without bounds, both neighbor months render and swiping moves focus.
  drag(250, 100);
  expect(neighbors()).toHaveLength(2);
  up();
  settle();
  expect(shownMonth()).toBe('November 2026');
  expect(
    screen.getByRole('gridcell', {
      name: dayName('Tuesday, November 17, 2026'),
    }),
  ).toHaveFocus();

  drag(50, 200);
  up();
  settle();
  drag(50, 200);
  up();
  settle();
  expect(shownMonth()).toBe('September 2026');
  expect(onChange).not.toHaveBeenCalled();
  unbounded.unmount();

  // Stays inside minDate and maxDate.
  const bounded = render(
    <DateRangeCalendar
      value={{ start: value, end: null }}
      minDate={new Date(2026, 9, 1)}
      maxDate={new Date(2026, 9, 31)}
    />,
  );
  drag(250, 50);
  up();
  settle();
  drag(50, 250);
  up();
  settle();
  expect(shownMonth()).toBe('October 2026');
  bounded.unmount();
});

test('<DatePicker /> keeps focus in the input and stays open after a swipe', async () => {
  function Controlled() {
    const [date, setDate] = useState<Date | null>(value);
    return <DatePicker label="Date" value={date} onChange={setDate} />;
  }
  render(<Controlled />);
  const input = screen.getByLabelText('Date');
  // Ariakit opens the popover with real timers.
  vi.useRealTimers();
  await userEvent.click(input);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

  drag(250, 100);
  up();
  settle();

  expect(shownMonth()).toBe('November 2026');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(input).toHaveFocus();
  expect(input).toHaveValue('2026-10-17');
});
