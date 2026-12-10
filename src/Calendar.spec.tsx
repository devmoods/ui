import type * as DateFns from 'date-fns';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { addDays, format } from 'date-fns';
import { enUS, nb } from 'date-fns/locale';
import { type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { onTestFinished } from 'vitest';

import { Calendar, DateRangeCalendar } from './Calendar';
import { dayName } from './testDayName';

// Spy on format, to see how much work a render does.
vi.mock('date-fns', async (importOriginal) => {
  const dateFns = await importOriginal<typeof DateFns>();
  return { ...dateFns, format: vi.fn(dateFns.format) };
});

const value = new Date(2026, 9, 17);

// Tab, like a keyboard user, until focus is on a day.
async function tabToDays() {
  const grid = screen.getByRole('grid');
  for (let i = 0; i < 5 && !grid.contains(document.activeElement); i++) {
    await userEvent.tab();
  }
  expect(grid).toContainElement(document.activeElement as HTMLElement);
}

function day(name: string) {
  return screen.getByRole('gridcell', { name: dayName(name) });
}

function navButtons() {
  return {
    previous: screen.getByRole('button', { name: 'Previous month' }),
    next: screen.getByRole('button', { name: 'Next month' }),
  };
}

// Voice control users say "click 17", so the name of a day must have the
// number on the button as a word of its own, not "17th".
test('<Calendar /> names each day with the number it shows across locales', () => {
  const cases = [
    ['default', undefined, 'Saturday, October 17, 2026, selected'],
    ['en-US', 'en-US', 'Saturday, October 17, 2026, selected'],
    ['nb-NO', 'nb-NO', 'lørdag 17. oktober 2026, selected'],
    ['enUS', enUS, 'Saturday, October 17, 2026, selected'],
    ['nb', nb, 'lørdag 17. oktober 2026, selected'],
  ] as const;

  for (const [label, locale, name] of cases) {
    const { unmount } = render(<Calendar value={value} locale={locale} />);
    expect(screen.getByRole('gridcell', { name }), label).toHaveTextContent(
      '17',
    );
    for (const cell of screen.getAllByRole('gridcell')) {
      const words = cell.getAttribute('aria-label')!.split(/[\s,.]+/);
      expect(words, `${label} ${cell.textContent}`).toContain(cell.textContent);
    }
    unmount();
  }
});

test('<Calendar /> and <DateRangeCalendar /> avoid redundant formatting and disabled checks on re-render', () => {
  const { rerender: rerenderCal, unmount: unmountCal } = render(
    <Calendar value={value} />,
  );
  vi.mocked(format).mockClear();
  rerenderCal(<Calendar value={value} />);
  // Only the month name.
  expect(format, 'Calendar format').toHaveBeenCalledTimes(1);
  unmountCal();

  const range = { start: value, end: null };
  const { rerender: rerenderRange, unmount: unmountRange } = render(
    <DateRangeCalendar value={range} />,
  );
  vi.mocked(format).mockClear();
  rerenderRange(<DateRangeCalendar value={range} />);
  expect(format, 'DateRangeCalendar format').toHaveBeenCalledTimes(1);
  unmountRange();

  for (const [label, Component] of [
    ['<Calendar />', Calendar],
    ['<DateRangeCalendar />', DateRangeCalendar],
  ] as const) {
    const isDateDisabled = vi.fn(() => true);
    const { rerender, unmount } = render(
      <Component isDateDisabled={isDateDisabled} />,
    );
    isDateDisabled.mockClear();
    rerender(<Component isDateDisabled={isDateDisabled} />);
    // The 42 days on screen, and the focused day.
    expect(isDateDisabled, label).toHaveBeenCalledTimes(43);
    unmount();
  }
});

test('<Calendar /> and <DateRangeCalendar /> do not steal focus on mount, and autoFocus focuses the target day with scrolling', async () => {
  const { unmount: unmountCalMount } = render(
    <>
      <input aria-label="Before" autoFocus />
      <Calendar value={value} />
    </>,
  );
  expect(screen.getByLabelText('Before')).toHaveFocus();
  unmountCalMount();

  const { unmount: unmountRangeMount } = render(
    <>
      <input aria-label="Before" autoFocus />
      <DateRangeCalendar value={{ start: value, end: null }} />
    </>,
  );
  expect(screen.getByLabelText('Before')).toHaveFocus();
  unmountRangeMount();

  // Only the date picker's popup focuses without scrolling.
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  onTestFinished(() => focus.mockRestore());
  const { unmount: unmountAuto } = render(<Calendar value={value} autoFocus />);
  const selected = day('Saturday, October 17, 2026');
  expect(selected).toHaveFocus();
  const i = focus.mock.contexts.indexOf(selected);
  expect(i).toBeGreaterThanOrEqual(0);
  expect(focus.mock.calls[i][0]).toBeUndefined();
  await userEvent.keyboard('{ArrowRight}');
  expect(day('Sunday, October 18, 2026')).toHaveFocus();
  unmountAuto();

  // autoFocus focuses today without a value.
  const { unmount: unmountToday } = render(<Calendar autoFocus />);
  expect(day(format(new Date(), 'EEEE, MMMM d, y'))).toHaveFocus();
  unmountToday();

  // autoFocus focuses again when toggled off and back on.
  const { rerender, unmount: unmountToggle } = render(
    <>
      <input aria-label="Other" />
      <Calendar value={value} autoFocus />
    </>,
  );
  expect(day('Saturday, October 17, 2026')).toHaveFocus();
  rerender(
    <>
      <input aria-label="Other" />
      <Calendar value={value} />
    </>,
  );
  act(() => screen.getByLabelText('Other').focus());
  rerender(
    <>
      <input aria-label="Other" />
      <Calendar value={value} autoFocus />
    </>,
  );
  expect(day('Saturday, October 17, 2026')).toHaveFocus();
  unmountToggle();

  // DateRangeCalendar autoFocus focuses the start (#189).
  render(
    <DateRangeCalendar
      value={{ start: new Date(2026, 9, 12), end: new Date(2026, 9, 15) }}
      autoFocus
    />,
  );
  expect(day('Monday, October 12, 2026')).toHaveFocus();
});

test('<Calendar autoFocus /> clamps initial focus to minDate and maxDate', () => {
  const minDate = addDays(new Date(), 40);
  const { unmount } = render(<Calendar autoFocus minDate={minDate} />);
  expect(day(format(minDate, 'EEEE, MMMM d, y'))).toHaveFocus();
  unmount();

  render(<Calendar value={value} maxDate={new Date(2026, 8, 30)} autoFocus />);
  expect(screen.getByText('September 2026')).toBeInTheDocument();
  expect(day('Wednesday, September 30, 2026')).toHaveFocus();
});

describe('<Calendar />', () => {
  test('renders month, weekday headers, selected/today/outside states, and custom label/caption/weekStartsOn', () => {
    const { unmount: unmountVal } = render(<Calendar value={value} />);
    expect(screen.getByRole('group', { name: 'Calendar' })).toBeVisible();
    expect(screen.getByText('October 2026')).toBeInTheDocument();
    expect(day('Saturday, October 17, 2026')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(day('Saturday, October 17, 2026')).toHaveAccessibleName(
      'Saturday, October 17, 2026, selected',
    );
    expect(day('Monday, September 28, 2026')).toHaveAttribute(
      'data-outside',
      'true',
    );
    expect(day('Monday, September 28, 2026')).toHaveAccessibleName(
      'Monday, September 28, 2026, outside current month',
    );
    expect(screen.getByRole('grid').textContent).toMatch(/^Mon/);
    unmountVal();

    const { unmount: unmountEmpty } = render(<Calendar value={null} />);
    const today = new Date();
    expect(screen.getByText(format(today, 'MMMM yyyy'))).toBeInTheDocument();
    const cell = day(format(today, 'EEEE, MMMM d, y'));
    expect(cell).toHaveAttribute('data-today', 'true');
    expect(cell).toHaveAccessibleName(
      `${format(today, 'EEEE, MMMM d, y')}, today`,
    );
    expect(cell).not.toHaveAttribute('aria-selected');
    unmountEmpty();

    render(
      <Calendar
        value={value}
        aria-label="Pick a day"
        caption="Choose wisely"
        weekStartsOn={0}
      />,
    );
    expect(screen.getByRole('group', { name: 'Pick a day' })).toBeVisible();
    expect(screen.getByText('Choose wisely')).toBeInTheDocument();
    expect(screen.getByRole('grid').textContent).toMatch(/^Sun/);
  });

  test('selects days on click and works without onChange', async () => {
    const onChange = vi.fn();
    const { unmount } = render(<Calendar value={value} onChange={onChange} />);
    await userEvent.click(day('Tuesday, October 20, 2026'));
    expect(onChange).toHaveBeenCalledWith(new Date(2026, 9, 20));
    expect(day('Tuesday, October 20, 2026')).toHaveFocus();
    unmount();

    render(<Calendar value={value} />);
    await userEvent.click(day('Tuesday, October 20, 2026'));
    await userEvent.keyboard('{Enter}');
    expect(day('Tuesday, October 20, 2026')).toHaveFocus();
  });

  test('moves focus with all navigation keys and selects with Enter and Space', async () => {
    const onChange = vi.fn();
    render(<Calendar value={value} onChange={onChange} />);

    await userEvent.click(day('Saturday, October 17, 2026'));
    onChange.mockClear();

    await userEvent.keyboard('{ArrowRight}');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 18));

    await userEvent.keyboard('{ArrowRight} ');
    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 19));

    await userEvent.keyboard('{ArrowDown}');
    expect(day('Monday, October 26, 2026')).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}');
    expect(day('Sunday, October 25, 2026')).toHaveFocus();

    await userEvent.keyboard('{ArrowUp}');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();

    await userEvent.keyboard('{Home}');
    expect(day('Monday, October 12, 2026')).toHaveFocus();

    await userEvent.keyboard('{End}');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();

    await userEvent.keyboard('{PageUp}');
    expect(screen.getByText('September 2026')).toBeInTheDocument();
    expect(day('Friday, September 18, 2026')).toHaveFocus();

    await userEvent.keyboard('{PageDown}');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();

    await userEvent.keyboard('{Shift>}{PageUp}{/Shift}');
    expect(day('Saturday, October 18, 2025')).toHaveFocus();

    await userEvent.keyboard('{Shift>}{PageDown}{/Shift}');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();

    await userEvent.keyboard('a');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();
  });

  test('skips disabled days, clamps focus to minDate/maxDate, and handles all days disabled', async () => {
    const onChange = vi.fn();
    const { unmount: unmountSkip } = render(
      <Calendar
        value={value}
        onChange={onChange}
        isDateDisabled={(date) => date.getDate() === 18}
      />,
    );
    expect(day('Sunday, October 18, 2026')).toBeDisabled();
    expect(day('Sunday, October 18, 2026')).toHaveAttribute(
      'data-disabled',
      'true',
    );
    await userEvent.click(day('Saturday, October 17, 2026'));
    await userEvent.keyboard('{ArrowRight}');
    expect(day('Monday, October 19, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(day('Saturday, October 17, 2026')).toHaveFocus();
    unmountSkip();

    const onAllDisabled = vi.fn();
    const { unmount: unmountAll } = render(
      <Calendar
        value={value}
        onChange={onAllDisabled}
        isDateDisabled={() => true}
      />,
    );
    expect(screen.getByRole('grid').querySelector('[tabindex="0"]')).toBeNull();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'Enter' });
    expect(onAllDisabled).not.toHaveBeenCalled();
    unmountAll();

    render(
      <Calendar
        value={value}
        minDate={new Date(2026, 9, 15)}
        maxDate={new Date(2026, 9, 19)}
      />,
    );
    expect(day('Wednesday, October 14, 2026')).toBeDisabled();
    expect(day('Tuesday, October 20, 2026')).toBeDisabled();
    await userEvent.click(day('Saturday, October 17, 2026'));
    await userEvent.keyboard('{ArrowUp}');
    expect(day('Thursday, October 15, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(day('Monday, October 19, 2026')).toHaveFocus();
  });

  test('navigates months with mouse and keyboard buttons while respecting minDate/maxDate', async () => {
    const user = userEvent.setup();

    // Mouse buttons clamp end-of-month day (Jan 31 -> Feb 28 -> Jan 28).
    const { unmount: unmountMouse } = render(
      <Calendar value={new Date(2026, 0, 31)} />,
    );
    let buttons = navButtons();
    await user.click(buttons.next);
    expect(screen.getByText('February 2026')).toBeInTheDocument();
    expect(day('Saturday, February 28, 2026')).toHaveFocus();
    await user.click(buttons.previous);
    expect(screen.getByText('January 2026')).toBeInTheDocument();
    expect(day('Wednesday, January 28, 2026')).toHaveFocus();
    unmountMouse();

    // Keyboard keeps focus on month buttons with aria-live="polite" and Tab enters the grid.
    const onChange = vi.fn();
    const { unmount: unmountKey } = render(
      <Calendar value={new Date(2026, 0, 15)} onChange={onChange} />,
    );
    buttons = navButtons();
    buttons.next.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByText('February 2026')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(buttons.next).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByText('March 2026')).toBeInTheDocument();
    expect(buttons.next).toHaveFocus();
    buttons.previous.focus();
    await user.keyboard(' ');
    expect(screen.getByText('February 2026')).toBeInTheDocument();
    expect(buttons.previous).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    await user.tab();
    expect(buttons.next).toHaveFocus();
    await user.tab();
    expect(day('Sunday, February 15, 2026')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(day('Monday, February 16, 2026')).toHaveFocus();
    unmountKey();

    // Does not go past minDate/maxDate months.
    const { unmount: unmountBounds } = render(
      <Calendar
        value={value}
        minDate={new Date(2026, 8, 20)}
        maxDate={new Date(2026, 10, 10)}
      />,
    );
    buttons = navButtons();
    expect(buttons.previous).not.toHaveAttribute('aria-disabled');
    await user.click(buttons.previous);
    expect(screen.getByText('September 2026')).toBeInTheDocument();
    expect(day('Sunday, September 20, 2026')).toHaveFocus();
    expect(buttons.previous).toHaveAttribute('aria-disabled', 'true');
    await user.click(buttons.previous);
    expect(screen.getByText('September 2026')).toBeInTheDocument();

    await user.click(buttons.next);
    expect(buttons.previous).not.toHaveAttribute('aria-disabled');
    await user.click(buttons.next);
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(day('Tuesday, November 10, 2026')).toHaveFocus();
    expect(buttons.next).toHaveAttribute('aria-disabled', 'true');
    await user.click(buttons.next);
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    unmountBounds();

    // Keeps focus on minDate when changing to its month.
    render(
      <Calendar
        value={new Date(2027, 0, 17)}
        minDate={new Date(2026, 11, 20)}
      />,
    );
    await user.click(navButtons().previous);
    expect(screen.getByText('December 2026')).toBeInTheDocument();
    expect(day('Sunday, December 20, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('places focus on the nearest allowed day, reacts to minDate changes, and handles disabled or out-of-bounds months', async () => {
    // 17th disabled -> 18th wins over 16th; rerender value to disabled -> 19th.
    const { rerender: rerenderNearest, unmount: unmountNearest } = render(
      <Calendar
        value={value}
        isDateDisabled={(date) => date.getDate() === 17}
      />,
    );
    expect(day('Sunday, October 18, 2026')).toHaveAttribute('tabindex', '0');
    rerenderNearest(
      <Calendar
        value={new Date(2026, 9, 18)}
        isDateDisabled={(date) => date.getDate() >= 17 && date.getDate() <= 18}
      />,
    );
    expect(day('Monday, October 19, 2026')).toHaveAttribute('tabindex', '0');
    unmountNearest();

    // Moves focus when minDate changes while focused inside, but not when focus is outside.
    const { rerender: rerenderMin, unmount: unmountMin } = render(
      <>
        <input aria-label="Other" />
        <Calendar value={value} />
      </>,
    );
    await userEvent.click(day('Saturday, October 17, 2026'));
    rerenderMin(
      <>
        <input aria-label="Other" />
        <Calendar value={value} minDate={new Date(2026, 9, 18)} />
      </>,
    );
    expect(day('Sunday, October 18, 2026')).toHaveFocus();
    await userEvent.click(screen.getByLabelText('Other'));
    rerenderMin(
      <>
        <input aria-label="Other" />
        <Calendar value={value} minDate={new Date(2026, 9, 20)} />
      </>,
    );
    expect(screen.getByLabelText('Other')).toHaveFocus();
    expect(day('Tuesday, October 20, 2026')).toHaveAttribute('tabindex', '0');
    unmountMin();

    // Shows the month the user asked for even when its first allowed day is farther than next month.
    const { unmount: unmountFar } = render(
      <Calendar
        value={new Date(2027, 0, 29)}
        isDateDisabled={(date) => date.getDay() === 0 || date.getDay() === 6}
      />,
    );
    await userEvent.click(navButtons().next);
    expect(screen.getByText('February 2027')).toBeInTheDocument();
    expect(day('Friday, February 26, 2027')).toHaveAttribute('tabindex', '0');
    unmountFar();

    // Shows a month where no day is allowed, and moves on to the next month.
    const { unmount: unmountJuly } = render(
      <Calendar
        value={new Date(2026, 5, 15)}
        isDateDisabled={(date) => date.getMonth() === 6}
      />,
    );
    await userEvent.click(navButtons().next);
    expect(screen.getByText('July 2026')).toBeInTheDocument();
    await userEvent.click(navButtons().next);
    expect(screen.getByText('August 2026')).toBeInTheDocument();
    expect(day('Saturday, August 15, 2026')).toHaveAttribute('tabindex', '0');
    unmountJuly();

    // Keeps the month on screen when nearest allowed days tie (Oct 30 wins over Nov 1).
    const { unmount: unmountTie } = render(
      <Calendar
        value={new Date(2026, 9, 31)}
        isDateDisabled={(date) => date.getDate() === 31}
      />,
    );
    expect(screen.getByText('October 2026')).toBeInTheDocument();
    expect(day('Friday, October 30, 2026')).toHaveAttribute('tabindex', '0');
    unmountTie();

    // Moves keyboard focus inside minDate when value is set before it.
    const minDate = new Date(2026, 10, 3);
    const { rerender: rerenderBefore, unmount: unmountBefore } = render(
      <Calendar value={new Date(2026, 10, 10)} minDate={minDate} />,
    );
    rerenderBefore(<Calendar value={value} minDate={minDate} />);
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(day('Tuesday, November 3, 2026')).toHaveAttribute('tabindex', '0');
    unmountBefore();

    // Shows the bounded month even when all days are disabled.
    render(
      <Calendar
        value={value}
        maxDate={new Date(2026, 8, 30)}
        isDateDisabled={() => true}
      />,
    );
    expect(screen.getByText('September 2026')).toBeInTheDocument();
    expect(day('Wednesday, September 30, 2026')).toBeDisabled();
  });

  test('stays on shown month on same-day re-render, follows external value changes, and resets after clearing (#190)', async () => {
    const user = userEvent.setup();
    const { rerender, unmount } = render(
      <Calendar value={new Date(2026, 9, 17)} />,
    );

    await user.click(day('Saturday, October 17, 2026'));
    await user.keyboard('{PageDown}');
    expect(screen.getByText('November 2026')).toBeInTheDocument();

    // A new Date object for the same day keeps the navigated month.
    rerender(<Calendar value={new Date(2026, 9, 17)} />);
    expect(screen.getByText('November 2026')).toBeInTheDocument();

    // External value change moves month and keyboard focus continues from it.
    rerender(<Calendar value={new Date(2027, 2, 10)} />);
    expect(screen.getByText('March 2027')).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    expect(day('Thursday, March 11, 2027')).toHaveFocus();
    unmount();

    // Clearing and re-supplying the same date resets back to its month (#190).
    const date = new Date(2026, 9, 17);
    const { rerender: rerenderClear } = render(<Calendar value={date} />);
    await user.click(navButtons().next);
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    rerenderClear(<Calendar value={null} />);
    rerenderClear(<Calendar value={new Date(date)} />);
    expect(screen.getByText('October 2026')).toBeInTheDocument();
    expect(day('Saturday, October 17, 2026')).toHaveAttribute('tabindex', '0');
  });
});

describe('<DateRangeCalendar />', () => {
  test('renders selected range, end-only month, empty/today state, and custom label/caption/weekStartsOn', () => {
    const { unmount: unmountRange } = render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 10), end: new Date(2026, 9, 12) }}
        caption="Your trip"
      />,
    );
    expect(screen.getByRole('group', { name: 'Date range' })).toBeVisible();
    expect(screen.getByText('Your trip')).toBeInTheDocument();
    expect(day('Saturday, October 10, 2026')).toHaveAccessibleName(
      'Saturday, October 10, 2026, range start',
    );
    expect(day('Saturday, October 10, 2026')).toHaveAttribute(
      'data-range-start',
      'true',
    );
    expect(day('Sunday, October 11, 2026')).toHaveAccessibleName(
      'Sunday, October 11, 2026, in range',
    );
    expect(day('Sunday, October 11, 2026')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(day('Monday, October 12, 2026')).toHaveAccessibleName(
      'Monday, October 12, 2026, range end',
    );
    expect(day('Monday, October 12, 2026')).toHaveAttribute(
      'data-range-end',
      'true',
    );
    expect(day('Tuesday, October 13, 2026')).not.toHaveAttribute(
      'aria-selected',
    );
    expect(day('Monday, September 28, 2026')).toHaveAccessibleName(
      'Monday, September 28, 2026, outside current month',
    );
    unmountRange();

    const { unmount: unmountEndOnly } = render(
      <DateRangeCalendar
        value={{ start: null, end: new Date(2027, 1, 3) }}
        aria-label="Trip"
        weekStartsOn={0}
      />,
    );
    expect(screen.getByRole('group', { name: 'Trip' })).toBeVisible();
    expect(screen.getByText('February 2027')).toBeInTheDocument();
    expect(screen.getByRole('grid').textContent).toMatch(/^Sun/);
    unmountEndOnly();

    render(<DateRangeCalendar value={null} />);
    const today = new Date();
    expect(screen.getByText(format(today, 'MMMM yyyy'))).toBeInTheDocument();
    expect(day(format(today, 'EEEE, MMMM d, y'))).toHaveAccessibleName(
      `${format(today, 'EEEE, MMMM d, y')}, today`,
    );
  });

  test('picks start and end dates, restarts on earlier or completed range, and works without onChange', async () => {
    const onChange = vi.fn();
    const { rerender, unmount } = render(
      <DateRangeCalendar value={null} onChange={onChange} />,
    );
    const start = new Date();
    start.setDate(10);

    await userEvent.click(day(format(start, 'EEEE, MMMM d, y')));
    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(start.getFullYear(), start.getMonth(), 10),
      end: null,
    });

    rerender(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 10), end: null }}
        onChange={onChange}
      />,
    );
    await userEvent.click(day('Wednesday, October 14, 2026'));
    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 9, 10),
      end: new Date(2026, 9, 14),
    });
    expect(day('Wednesday, October 14, 2026')).toHaveFocus();

    // Clicking a day before start starts a new range.
    await userEvent.click(day('Monday, October 5, 2026'));
    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 9, 5),
      end: null,
    });

    // Clicking when both ends are set starts a new range.
    rerender(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 10), end: new Date(2026, 9, 12) }}
        onChange={onChange}
      />,
    );
    await userEvent.click(day('Tuesday, October 20, 2026'));
    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 9, 20),
      end: null,
    });
    unmount();

    // Works without onChange.
    render(
      <DateRangeCalendar value={{ start: new Date(2026, 9, 10), end: null }} />,
    );
    await userEvent.click(day('Tuesday, October 20, 2026'));
    expect(day('Tuesday, October 20, 2026')).toHaveFocus();
  });

  test('moves focus with all navigation keys and selects with Enter and Space', async () => {
    const onChange = vi.fn();
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 17), end: null }}
        onChange={onChange}
      />,
    );

    await tabToDays();
    await userEvent.keyboard('{ArrowRight}');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 9, 17),
      end: new Date(2026, 9, 18),
    });

    await userEvent.keyboard('{ArrowRight} ');
    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 9, 17),
      end: new Date(2026, 9, 19),
    });

    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}');
    expect(day('Friday, October 16, 2026')).toHaveFocus();

    await userEvent.keyboard('{ArrowDown}');
    expect(day('Friday, October 23, 2026')).toHaveFocus();

    await userEvent.keyboard('{ArrowUp}');
    expect(day('Friday, October 16, 2026')).toHaveFocus();

    await userEvent.keyboard('{Home}');
    expect(day('Monday, October 12, 2026')).toHaveFocus();

    await userEvent.keyboard('{End}');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();

    await userEvent.keyboard('{PageUp}');
    expect(day('Friday, September 18, 2026')).toHaveFocus();

    await userEvent.keyboard('{PageDown}');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();

    await userEvent.keyboard('{Shift>}{PageUp}{/Shift}');
    expect(day('Saturday, October 18, 2025')).toHaveFocus();

    await userEvent.keyboard('{Shift>}{PageDown}{/Shift}');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();

    await userEvent.keyboard('a');
    expect(day('Sunday, October 18, 2026')).toHaveFocus();
  });

  test('skips disabled days, clamps focus to minDate/maxDate, and handles all days disabled', async () => {
    const onChange = vi.fn();
    const { unmount: unmountSkip } = render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 17), end: null }}
        isDateDisabled={(date) => date.getDate() === 18}
        onChange={onChange}
      />,
    );
    const disabledDay = day('Sunday, October 18, 2026');
    expect(disabledDay).toBeDisabled();
    fireEvent.click(disabledDay);
    expect(onChange).not.toHaveBeenCalled();
    await tabToDays();
    await userEvent.keyboard('{ArrowRight}');
    expect(day('Monday, October 19, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(day('Saturday, October 17, 2026')).toHaveFocus();
    unmountSkip();

    const onAllDisabled = vi.fn();
    const { unmount: unmountAll } = render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 17), end: null }}
        onChange={onAllDisabled}
        isDateDisabled={() => true}
      />,
    );
    expect(screen.getByRole('grid').querySelector('[tabindex="0"]')).toBeNull();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'Enter' });
    expect(onAllDisabled).not.toHaveBeenCalled();
    unmountAll();

    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 17), end: null }}
        minDate={new Date(2026, 9, 15)}
        maxDate={new Date(2026, 9, 19)}
      />,
    );
    await tabToDays();
    await userEvent.keyboard('{ArrowUp}');
    expect(day('Thursday, October 15, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(day('Monday, October 19, 2026')).toHaveFocus();
  });

  test('navigates months with mouse and keyboard buttons while respecting minDate/maxDate', async () => {
    const user = userEvent.setup();

    const { unmount: unmountMouse } = render(
      <DateRangeCalendar value={{ start: new Date(2026, 0, 31), end: null }} />,
    );
    let buttons = navButtons();
    await user.click(buttons.next);
    expect(screen.getByText('February 2026')).toBeInTheDocument();
    expect(day('Saturday, February 28, 2026')).toHaveFocus();
    await user.click(buttons.previous);
    await user.click(buttons.previous);
    expect(screen.getByText('December 2025')).toBeInTheDocument();
    expect(day('Sunday, December 28, 2025')).toHaveFocus();
    unmountMouse();

    const onChange = vi.fn();
    const { unmount: unmountKey } = render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 0, 15), end: null }}
        onChange={onChange}
      />,
    );
    buttons = navButtons();
    buttons.next.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByText('February 2026')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(buttons.next).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByText('March 2026')).toBeInTheDocument();
    expect(buttons.next).toHaveFocus();
    buttons.previous.focus();
    await user.keyboard(' ');
    expect(screen.getByText('February 2026')).toBeInTheDocument();
    expect(buttons.previous).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    await user.tab();
    expect(buttons.next).toHaveFocus();
    await user.tab();
    expect(day('Sunday, February 15, 2026')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(day('Monday, February 16, 2026')).toHaveFocus();
    unmountKey();

    const { unmount: unmountBounds } = render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 17), end: null }}
        minDate={new Date(2026, 8, 20)}
        maxDate={new Date(2026, 10, 10)}
      />,
    );
    buttons = navButtons();
    await user.click(buttons.previous);
    expect(day('Sunday, September 20, 2026')).toHaveFocus();
    expect(buttons.previous).toHaveAttribute('aria-disabled', 'true');
    await user.click(buttons.previous);
    expect(screen.getByText('September 2026')).toBeInTheDocument();
    await user.click(buttons.next);
    expect(buttons.previous).not.toHaveAttribute('aria-disabled');
    await user.click(buttons.next);
    expect(day('Tuesday, November 10, 2026')).toHaveFocus();
    expect(buttons.next).toHaveAttribute('aria-disabled', 'true');
    await user.click(buttons.next);
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    unmountBounds();

    const { unmount: unmountMaxMonth } = render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 6, 17), end: null }}
        maxDate={new Date(2026, 7, 5)}
      />,
    );
    await user.click(navButtons().next);
    expect(screen.getByText('August 2026')).toBeInTheDocument();
    expect(day('Wednesday, August 5, 2026')).toHaveAttribute('tabindex', '0');
    unmountMaxMonth();

    render(
      <DateRangeCalendar
        value={{ start: new Date(2027, 0, 17), end: null }}
        minDate={new Date(2026, 11, 20)}
      />,
    );
    await user.click(navButtons().previous);
    expect(screen.getByText('December 2026')).toBeInTheDocument();
    expect(day('Sunday, December 20, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('places initial focus on nearest allowed day and handles disabled or out-of-bounds months', async () => {
    const { unmount: unmountMin } = render(
      <DateRangeCalendar
        value={{ start: value, end: null }}
        minDate={new Date(2026, 10, 3)}
      />,
    );
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(day('Tuesday, November 3, 2026')).toHaveAttribute('tabindex', '0');
    unmountMin();

    const { unmount: unmountFar } = render(
      <DateRangeCalendar
        value={{ start: new Date(2027, 0, 29), end: null }}
        isDateDisabled={(date) => date.getDay() === 0 || date.getDay() === 6}
      />,
    );
    await userEvent.click(navButtons().next);
    expect(screen.getByText('February 2027')).toBeInTheDocument();
    expect(day('Friday, February 26, 2027')).toHaveAttribute('tabindex', '0');
    unmountFar();

    const { unmount: unmountJuly } = render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 5, 15), end: null }}
        isDateDisabled={(date) => date.getMonth() === 6}
      />,
    );
    await userEvent.click(navButtons().next);
    expect(screen.getByText('July 2026')).toBeInTheDocument();
    unmountJuly();

    const maxDate = addDays(new Date(), -40);
    const { unmount: unmountMax } = render(
      <DateRangeCalendar maxDate={maxDate} />,
    );
    expect(day(format(maxDate, 'EEEE, MMMM d, y'))).toHaveAttribute(
      'tabindex',
      '0',
    );
    unmountMax();

    render(
      <DateRangeCalendar
        value={{ start: value, end: null }}
        isDateDisabled={(date) => date.getDate() === 17}
      />,
    );
    expect(day('Sunday, October 18, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('follows external value changes and navigates months from the updated start (#189)', async () => {
    const user = userEvent.setup();
    const { rerender, unmount } = render(
      <DateRangeCalendar value={{ start: new Date(2026, 9, 10), end: null }} />,
    );
    await tabToDays();
    await user.keyboard('{PageDown}');
    expect(screen.getByText('November 2026')).toBeInTheDocument();

    rerender(
      <DateRangeCalendar value={{ start: new Date(2027, 2, 10), end: null }} />,
    );
    expect(screen.getByText('March 2027')).toBeInTheDocument();
    expect(day('Wednesday, March 10, 2027')).toHaveFocus();

    await user.click(navButtons().next);
    expect(screen.getByText('April 2027')).toBeInTheDocument();
    expect(day('Saturday, April 10, 2027')).toHaveFocus();

    rerender(
      <DateRangeCalendar value={{ start: new Date(2027, 5, 10), end: null }} />,
    );
    await user.click(navButtons().previous);
    expect(screen.getByText('May 2027')).toBeInTheDocument();
    expect(day('Monday, May 10, 2027')).toHaveFocus();
    unmount();

    // Changing month from a value updated externally (#189).
    const { rerender: rerenderExt } = render(
      <DateRangeCalendar value={{ start: new Date(2026, 0, 31), end: null }} />,
    );
    rerenderExt(
      <DateRangeCalendar value={{ start: new Date(2026, 2, 5), end: null }} />,
    );
    await user.click(navButtons().next);
    expect(screen.getByText('April 2026')).toBeInTheDocument();
    expect(day('Sunday, April 5, 2026')).toHaveFocus();

    rerenderExt(
      <DateRangeCalendar value={{ start: new Date(2026, 6, 31), end: null }} />,
    );
    rerenderExt(
      <DateRangeCalendar value={{ start: new Date(2026, 7, 4), end: null }} />,
    );
    await user.click(navButtons().previous);
    expect(screen.getByText('July 2026')).toBeInTheDocument();
    expect(day('Saturday, July 4, 2026')).toHaveFocus();
  });
});

test('<Calendar /> and <DateRangeCalendar /> move the today mark at midnight', () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  try {
    const cases = [
      ['<Calendar />', <Calendar key="calendar" value={value} />],
      [
        '<DateRangeCalendar />',
        <DateRangeCalendar key="range" value={{ start: value, end: null }} />,
      ],
    ] as const;

    for (const [label, element] of cases) {
      vi.setSystemTime(new Date(2026, 9, 20, 23, 59));
      const { unmount } = render(element);
      expect(day('Tuesday, October 20, 2026'), label).toHaveAttribute(
        'data-today',
        'true',
      );

      act(() => {
        vi.advanceTimersByTime(2 * 60 * 1000);
      });

      expect(day('Tuesday, October 20, 2026'), label).not.toHaveAttribute(
        'data-today',
      );
      expect(day('Wednesday, October 21, 2026'), label).toHaveAttribute(
        'data-today',
        'true',
      );
      unmount();
    }
  } finally {
    vi.useRealTimers();
  }
});

describe('server rendering', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // The server renders on one day, and the browser hydrates on another.
  async function hydrateLater(element: ReactElement, browserDay: Date) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 20, 12));
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    const serverHtml = container.innerHTML;

    vi.setSystemTime(browserDay);
    const consoleError = vi.spyOn(console, 'error');
    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, element, { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    return {
      container,
      serverHtml,
      unmount: () => act(() => root.unmount()),
    };
  }

  test('hydrates Calendar and DateRangeCalendar across a day boundary for empty, valued, and Invalid Date states', async () => {
    // Without a value.
    for (const [label, element] of [
      ['<Calendar />', <Calendar key="calendar" />],
      ['<DateRangeCalendar />', <DateRangeCalendar key="range" />],
    ] as const) {
      const { container, serverHtml, unmount } = await hydrateLater(
        element,
        new Date(2026, 10, 2, 12),
      );
      expect(serverHtml, label).not.toContain('2026');
      expect(container, label).toHaveTextContent('November 2026');
      const today = container.querySelector('[data-today="true"]');
      expect(today, label).toHaveAccessibleName(
        'Monday, November 2, 2026, today',
      );
      expect(today, label).toHaveAttribute('tabindex', '0');
      unmount();
    }

    // With a value.
    for (const [label, element] of [
      ['<Calendar />', <Calendar key="calendar" value={value} />],
      [
        '<DateRangeCalendar />',
        <DateRangeCalendar key="range" value={{ start: value, end: null }} />,
      ],
    ] as const) {
      const { container, serverHtml, unmount } = await hydrateLater(
        element,
        new Date(2026, 9, 21, 12),
      );
      expect(serverHtml, label).not.toContain('data-today');
      expect(container, label).toHaveTextContent('October 2026');
      expect(
        container.querySelector('[data-date="2026-10-17"]'),
        label,
      ).toHaveAccessibleName(/^Saturday, October 17, 2026, /);
      expect(
        container.querySelector('[data-today="true"]'),
        label,
      ).toHaveAccessibleName('Wednesday, October 21, 2026, today');
      unmount();
    }

    // With an Invalid Date.
    for (const [label, element] of [
      ['<Calendar />', <Calendar key="calendar" value={new Date('x')} />],
      [
        '<DateRangeCalendar />',
        <DateRangeCalendar
          key="range"
          value={{ start: new Date('x'), end: null }}
        />,
      ],
    ] as const) {
      const { container, serverHtml, unmount } = await hydrateLater(
        element,
        new Date(2026, 10, 2, 12),
      );
      expect(serverHtml, label).toContain('aria-busy="true"');
      expect(container, label).toHaveTextContent('November 2026');
      expect(
        container.querySelector('[aria-selected="true"]'),
        label,
      ).toBeNull();
      unmount();
    }
  });

  test('keeps the label, caption, and aria-busy before today is known', () => {
    const html = renderToString(
      <Calendar aria-label="Pick a day" caption="Choose wisely" />,
    );
    const container = document.createElement('div');
    container.innerHTML = html;

    expect(container.firstElementChild).toHaveAttribute(
      'aria-label',
      'Pick a day',
    );
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
    expect(container).toHaveTextContent('Choose wisely');
  });
});

test('<Calendar /> and <DateRangeCalendar /> handle Invalid Date values gracefully', () => {
  const currentMonth = format(new Date(), 'MMMM yyyy');

  const { unmount: unmountCal } = render(<Calendar value={new Date('x')} />);
  expect(screen.getByText(currentMonth)).toBeVisible();
  expect(screen.queryByRole('gridcell', { selected: true })).toBeNull();
  unmountCal();

  const invalidRanges = [
    ['start', { start: new Date('x'), end: null }],
    ['end', { start: null, end: new Date('x') }],
    ['start and end', { start: new Date('x'), end: new Date('x') }],
  ] as const;
  for (const [label, range] of invalidRanges) {
    const { unmount } = render(<DateRangeCalendar value={range} />);
    expect(screen.getByText(currentMonth), label).toBeVisible();
    expect(
      screen.queryByRole('gridcell', { selected: true }),
      label,
    ).toBeNull();
    unmount();
  }

  // Keeps valid end when start is invalid.
  render(
    <DateRangeCalendar
      value={{ start: new Date('x'), end: new Date(2026, 9, 17) }}
    />,
  );
  expect(screen.getByText('October 2026')).toBeVisible();
  expect(screen.getByRole('gridcell', { selected: true })).toHaveAccessibleName(
    'Saturday, October 17, 2026, range end',
  );
});
