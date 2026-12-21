import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Activity, type ReactNode, useRef, useState } from 'react';

import { Calendar, type DateRange, DateRangeCalendar } from './Calendar';
import { DatePicker } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import { dayName } from './testDayName';
import { useSwipeMonth } from './useSwipeMonth';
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

test('<Calendar /> shows the next month after a swipe to the left', () => {
  const onChange = vi.fn();
  render(<Calendar value={value} onChange={onChange} />);

  drag(250, 100);

  // The days follow the finger, with the months around peeking in.
  expect(track().style.transform).toBe('translateX(-150px)');
  expect(track().style.transition).toBe('none');
  expect(neighbors()).toHaveLength(2);

  for (const neighbor of neighbors()) {
    expect(neighbor).toHaveAttribute('aria-hidden', 'true');
  }

  // The neighbors are hidden, so each day is found once.
  expect(
    screen.getAllByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  ).toHaveLength(1);

  up();

  // The days slide the rest of the way: the width of a month and the gap.
  expect(track().style.transform).toBe('translateX(-316px)');
  expect(track().style.transition).toMatch(/^transform \d+ms/);
  expect(shownMonth()).toBe('October 2026');

  settle();

  expect(shownMonth()).toBe('November 2026');
  expect(track().getAttribute('style')).toBeFalsy();
  expect(neighbors()).toHaveLength(0);
  expect(onChange).not.toHaveBeenCalled();
});

test('<Calendar /> shows the month before after a swipe to the right', () => {
  render(<Calendar value={value} />);

  drag(50, 200);
  up();
  settle();

  expect(shownMonth()).toBe('September 2026');
});

test('<Calendar /> uses the width of the days to decide', () => {
  render(<Calendar value={value} />);
  Object.defineProperty(grid().children[1], 'offsetWidth', { value: 600 });

  // 100px is a quarter of the fallback width, but not of 600px.
  drag(300, 200);
  up();
  settle();

  expect(shownMonth()).toBe('October 2026');

  drag(400, 200);
  up();

  // Over a quarter of 600px.
  expect(track().style.transform).toBe('translateX(-616px)');

  settle();

  expect(shownMonth()).toBe('November 2026');
});

test('<Calendar /> stays on the month after a short, slow drag', () => {
  render(<Calendar value={value} />);

  drag(200, 150);
  up();

  expect(track().style.transform).toBe('translateX(0px)');

  settle();

  expect(shownMonth()).toBe('October 2026');
  expect(track().getAttribute('style')).toBeFalsy();
  expect(neighbors()).toHaveLength(0);
});

test('<Calendar /> changes month after a short flick', () => {
  render(<Calendar value={value} />);

  down(200);
  now += 10;
  move(185);
  now += 10;
  move(170);
  up();
  settle();

  expect(shownMonth()).toBe('November 2026');
});

test('<Calendar /> stays on the month when a flick stops before it is let go', () => {
  render(<Calendar value={value} />);

  down(200);
  now += 10;
  move(185);
  now += 10;
  move(170);
  now += 500;
  up();
  settle();

  expect(shownMonth()).toBe('October 2026');
});

test('<Calendar /> stays on the month when the finger moves back at the end', () => {
  render(<Calendar value={value} />);

  drag(250, 100);
  now += 10;
  move(140);
  up();
  settle();

  expect(shownMonth()).toBe('October 2026');
});

test('<Calendar /> leaves moves up and down to the browser', () => {
  render(<Calendar value={value} />);

  down(100, 100);
  move(105, 130);
  move(250, 130);
  up();
  settle();

  expect(track().getAttribute('style')).toBeFalsy();
  expect(shownMonth()).toBe('October 2026');
});

test('<Calendar /> waits for a move long enough to tell the direction', () => {
  render(<Calendar value={value} />);

  down(100);
  move(95);

  expect(track().getAttribute('style')).toBeFalsy();

  up();
  settle();

  expect(shownMonth()).toBe('October 2026');
});

test.each([
  ['a mouse', { pointerType: 'mouse' }],
  ['a second finger', { isPrimary: false }],
])('<Calendar /> does not swipe with %s', (_, options) => {
  render(<Calendar value={value} />);

  drag(250, 100, options);
  up();
  settle();

  expect(track().getAttribute('style')).toBeFalsy();
  expect(shownMonth()).toBe('October 2026');
});

test('<Calendar /> does not swipe when the pointer down is handled', () => {
  render(
    <div onPointerDownCapture={(event) => event.preventDefault()}>
      <Calendar value={value} />
    </div>,
  );

  drag(250, 100);
  up();
  settle();

  expect(shownMonth()).toBe('October 2026');
});

test('<Calendar /> follows only the finger that started the swipe', () => {
  render(<Calendar value={value} />);

  drag(250, 100);
  move(0, 100, 2);
  up(2);
  fireEvent.pointerCancel(grid(), { pointerId: 2 });

  expect(track().style.transform).toBe('translateX(-150px)');

  up();
  settle();

  expect(shownMonth()).toBe('November 2026');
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

test('<Calendar /> keeps its swipes from a panel that closes by swiping', () => {
  const onClose = vi.fn();
  render(
    <SwipeablePanel onClose={onClose}>
      <Calendar value={value} />
    </SwipeablePanel>,
  );

  // The second swipe starts while the days still slide.
  drag(250, 100);
  up();
  drag(250, 100);
  up();
  settle();

  expect(shownMonth()).toBe('December 2026');
  expect(onClose).not.toHaveBeenCalled();
});

test('<Calendar /> lets a panel around it let go of the touch', () => {
  render(
    <SwipeablePanel onClose={vi.fn()}>
      <Calendar value={value} />
    </SwipeablePanel>,
  );

  // The panel sees the first small move, before the calendar takes it.
  down(200);
  move(195);
  move(150);
  up();
  settle();

  // So the panel no longer stops the page from scrolling.
  const touchMove = new Event('touchmove', { cancelable: true });
  document.dispatchEvent(touchMove);

  expect(touchMove.defaultPrevented).toBe(false);
});

test('<Calendar /> springs back when the browser cancels the swipe', () => {
  render(<Calendar value={value} />);

  drag(250, 100);
  fireEvent.pointerCancel(grid(), { pointerId: 1 });

  expect(track().style.transform).toBe('translateX(0px)');

  settle();

  expect(shownMonth()).toBe('October 2026');
  expect(track().getAttribute('style')).toBeFalsy();

  // A cancel without a swipe does nothing.
  down(100);
  fireEvent.pointerCancel(grid(), { pointerId: 1 });

  expect(track().getAttribute('style')).toBeFalsy();
});

test('<Calendar /> does not pick the day a swipe ends on', async () => {
  const onChange = vi.fn();
  render(<Calendar value={value} onChange={onChange} />);

  // A click from a finger or a pen has `detail` 1.
  drag(150, 50);
  up();
  fireEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Wednesday, October 14, 2026'),
    }),
    { detail: 1 },
  );

  expect(onChange).not.toHaveBeenCalled();

  // A tap while the days slide ends the slide, and picks nothing.
  down(100);
  up();

  expect(shownMonth()).toBe('November 2026');

  fireEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Saturday, November 14, 2026'),
    }),
    { detail: 1 },
  );

  expect(onChange).not.toHaveBeenCalled();

  // A later tap picks the day.
  vi.useRealTimers();
  await userEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Saturday, November 14, 2026'),
    }),
  );

  expect(onChange).toHaveBeenCalledWith(new Date(2026, 10, 14));
});

test('<Calendar /> picks the day of a click after a canceled swipe', async () => {
  const onChange = vi.fn();
  render(<Calendar value={value} onChange={onChange} />);

  drag(250, 100);
  fireEvent.pointerCancel(grid(), { pointerId: 1 });
  settle();

  vi.useRealTimers();
  await userEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Wednesday, October 14, 2026'),
    }),
  );

  expect(onChange).toHaveBeenCalledWith(new Date(2026, 9, 14));
});

test('<Calendar /> picks the day of a keyboard click after a swipe', () => {
  const onChange = vi.fn();
  render(<Calendar value={value} onChange={onChange} />);
  const day = (name: string) =>
    screen.getByRole('gridcell', { name: dayName(name) });

  // A touch swipe that springs back makes no click. A click from a screen
  // reader or the keyboard has `detail` 0, and is not from the swipe.
  drag(150, 120);
  up();
  settle();

  expect(shownMonth()).toBe('October 2026');

  fireEvent.click(day('Wednesday, October 14, 2026'));

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 14));

  // The same after a swipe to the next month.
  drag(250, 100);
  up();
  settle();

  expect(shownMonth()).toBe('November 2026');

  fireEvent.click(day('Saturday, November 14, 2026'));

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 10, 14));
});

test('<Calendar /> starts a new swipe while the days still slide', () => {
  render(<Calendar value={value} />);

  drag(250, 100);
  up();
  drag(250, 100);

  // The first month is done, and the next one follows the finger.
  expect(shownMonth()).toBe('November 2026');
  expect(track().style.transform).toBe('translateX(-150px)');

  up();
  settle();

  expect(shownMonth()).toBe('December 2026');
});

test.each([
  ['Calendar', (date: Date) => <Calendar value={date} />],
  [
    'DateRangeCalendar',
    (date: Date) => <DateRangeCalendar value={{ start: date, end: null }} />,
  ],
])('<%s /> shows a date set from outside while the days slide', (_, ui) => {
  const { rerender } = render(ui(value));

  drag(250, 100);
  up();
  rerender(ui(new Date(2026, 5, 15)));

  expect(shownMonth()).toBe('June 2026');

  settle();

  expect(shownMonth()).toBe('June 2026');
  expect(track().getAttribute('style')).toBeFalsy();
  expect(neighbors()).toHaveLength(0);
});

test('<Calendar /> stretches at the last month, and stays there', () => {
  render(<Calendar value={value} maxDate={new Date(2026, 9, 31)} />);

  drag(250, 50);

  // Only the month before is shown.
  expect(neighbors()).toHaveLength(1);

  // The days move much less than the finger.
  const offset = Number(/-?[\d.]+/.exec(track().style.transform)![0]);

  expect(offset).toBeLessThan(0);
  expect(offset).toBeGreaterThan(-60);

  up();
  settle();

  expect(shownMonth()).toBe('October 2026');
});

test('<Calendar /> stays at the first month', () => {
  render(<Calendar value={value} minDate={new Date(2026, 9, 1)} />);

  drag(50, 250);

  expect(neighbors()).toHaveLength(1);

  up();
  settle();

  expect(shownMonth()).toBe('October 2026');
});

test('<Calendar /> changes month at once with reduced motion', () => {
  const matchMedia = window.matchMedia;
  onTestFinished(() => {
    window.matchMedia = matchMedia;
  });
  window.matchMedia = (query) =>
    ({ matches: query.includes('reduce') }) as MediaQueryList;
  render(<Calendar value={value} />);

  drag(250, 100);
  up();

  expect(shownMonth()).toBe('November 2026');
  expect(track().getAttribute('style')).toBeFalsy();
});

test('<Calendar /> moves focus to the new month when it is in the days', () => {
  render(<Calendar value={value} />);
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
});

test('<Calendar /> leaves focus alone when it is outside the days', () => {
  render(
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
});

test('<Calendar /> stops the slide when it unmounts', () => {
  const { unmount } = render(<Calendar value={value} />);

  drag(250, 100);
  up();
  unmount();

  expect(vi.getTimerCount()).toBe(0);
});

test('<DateRangeCalendar /> changes month with a swipe', () => {
  const onChange = vi.fn();
  render(
    <DateRangeCalendar
      value={{ start: value, end: null }}
      onChange={onChange}
    />,
  );

  drag(250, 100);
  up();
  settle();

  expect(shownMonth()).toBe('November 2026');

  drag(50, 200);
  up();
  settle();
  drag(50, 200);
  up();
  settle();

  expect(shownMonth()).toBe('September 2026');
  expect(onChange).not.toHaveBeenCalled();
});

test('<DateRangeCalendar /> moves focus to the new month when it is in the days', () => {
  render(<DateRangeCalendar value={{ start: value, end: null }} />);
  act(() =>
    screen
      .getByRole('gridcell', { name: dayName('Saturday, October 17, 2026') })
      .focus(),
  );

  drag(250, 100);
  up();
  settle();

  expect(
    screen.getByRole('gridcell', {
      name: dayName('Tuesday, November 17, 2026'),
    }),
  ).toHaveFocus();
});

test('<DateRangeCalendar /> stays inside minDate and maxDate', () => {
  render(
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
});

test('<DateRangeCalendar /> without bounds can swipe both ways', () => {
  render(<DateRangeCalendar value={{ start: value, end: null }} />);

  drag(250, 100);

  expect(neighbors()).toHaveLength(2);

  up();
  settle();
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

test.each([
  ['DatePicker', ''],
  ['DateRangePicker', ''],
  ['DatePicker', ', also after Enter'],
  ['DateRangePicker', ', also after Enter'],
])(
  '<%s /> ArrowDown after a swipe and the same typed value shows its month again%s',
  async (picker, enterFirst) => {
    const onChange = vi.fn();
    function Controlled() {
      const [date, setDate] = useState<Date | null>(value);
      const [range, setRange] = useState<DateRange | null>({
        start: value,
        end: value,
      });
      return picker === 'DatePicker' ? (
        <DatePicker
          label="Date"
          value={date}
          onChange={(next) => {
            setDate(next);
            onChange(next);
          }}
        />
      ) : (
        <DateRangePicker
          label="Dates"
          value={range}
          onChange={(next) => {
            setRange(next);
            onChange(next);
          }}
        />
      );
    }
    render(<Controlled />);
    const input = screen.getByRole('combobox');
    // Ariakit opens the popover with real timers.
    vi.useRealTimers();
    const user = userEvent.setup();
    await user.click(input);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    drag(250, 100);
    up();
    settle();

    expect(shownMonth()).toBe('November 2026');
    expect(input).toHaveFocus();

    vi.useRealTimers();
    await user.clear(input);
    await user.keyboard(
      picker === 'DatePicker' ? '2026-10-17' : '2026-10-17 - 2026-10-17',
    );
    if (enterFirst) {
      await user.keyboard('{Enter}');

      expect(input).toHaveFocus();
    }
    await user.keyboard('{ArrowDown}');

    const day = screen.getByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    });
    await waitFor(() => expect(day).toHaveFocus());

    expect(shownMonth()).toBe('October 2026');

    onChange.mockClear();
    // Enter picks the day that has focus, not the one in November. A
    // range needs a second day.
    await user.keyboard('{Enter}');
    if (picker === 'DateRangePicker') {
      await user.keyboard('{Enter}');
    }

    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      picker === 'DatePicker' ? value : { start: value, end: value },
    );
  },
);

test('<Calendar /> resets inline swipe styles and settling state when hidden by <Activity>', () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <Activity mode="visible">
      <Calendar value={value} onChange={onChange} />
    </Activity>,
  );

  // Start a swipe to next month and hide before the settle timer finishes.
  drag(250, 100);
  up();

  expect(track().style.transform).not.toBe('');

  rerender(
    <Activity mode="hidden">
      <Calendar value={value} onChange={onChange} />
    </Activity>,
  );

  expect(vi.getTimerCount()).toBe(0);

  rerender(
    <Activity mode="visible">
      <Calendar value={value} onChange={onChange} />
    </Activity>,
  );

  expect(shownMonth()).toBe('October 2026');
  expect(track().style.transform).toBe('');
  expect(track().style.transition).toBe('');
  expect(neighbors()).toHaveLength(0);

  // Tapping a day after returning should pick the day rather than jumping months.
  down(100);
  up();
  fireEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Wednesday, October 14, 2026'),
    }),
    { detail: 1 },
  );

  expect(shownMonth()).toBe('October 2026');
  expect(onChange).toHaveBeenCalledWith(new Date(2026, 9, 14));
});

test('useSwipeMonth lets the app remove the track when the month changes', () => {
  function Months() {
    const viewportRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const [month, setMonth] = useState(value);
    const { swipeHandlers } = useSwipeMonth({
      viewportRef,
      trackRef,
      month,
      canGo: () => true,
      onSwipe: (step) =>
        setMonth(new Date(month.getFullYear(), month.getMonth() + step)),
    });
    // Like a calendar that shows a year view after a swipe.
    const moved = month !== value;
    return (
      <div role="grid" {...swipeHandlers} ref={viewportRef}>
        <span>{moved ? 'Year view' : 'Month view'}</span>
        {!moved && <div ref={trackRef} />}
      </div>
    );
  }
  render(<Months />);

  drag(250, 100);
  up();
  settle();

  expect(screen.getByText('Year view')).toBeInTheDocument();
});

test('useSwipeMonth does nothing to a track that is not there', () => {
  const onSwipe = vi.fn();
  function NoTrack() {
    const viewportRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const { swipeHandlers } = useSwipeMonth({
      viewportRef,
      trackRef,
      month: value,
      canGo: () => true,
      onSwipe,
    });
    return <div role="grid" {...swipeHandlers} ref={viewportRef} />;
  }
  render(<NoTrack />);

  drag(250, 100);
  up();
  settle();

  expect(onSwipe).toHaveBeenCalledWith(1);
});

test('a throwing onSwipe still releases the track', () => {
  function Months() {
    const viewportRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const { swiping, swipeHandlers } = useSwipeMonth({
      viewportRef,
      trackRef,
      month: value,
      canGo: () => true,
      onSwipe() {
        throw new Error('failed');
      },
    });
    return (
      <div role="grid" {...swipeHandlers} ref={viewportRef}>
        <div ref={trackRef}>{swiping ? 'Moving' : 'Still'}</div>
      </div>
    );
  }
  render(<Months />);
  drag(250, 100);
  up();
  act(() => {
    expect(() => vi.advanceTimersByTime(400)).toThrow('failed');
  });

  expect(screen.getByText('Still').style.transform).toBe('');
});
