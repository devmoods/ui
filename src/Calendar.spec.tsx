import type * as DateFns from 'date-fns';

import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { addDays, format, startOfDay } from 'date-fns';
import { enUS, nb } from 'date-fns/locale';
import { createRef, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { onTestFinished } from 'vitest';

import { type CalendarProps, type DateLocale, type WeekDay } from '.';

import { Calendar, DateRangeCalendar } from './Calendar';
import { LocaleProvider } from './LocaleProvider';
import { dayName } from './testDayName';

// Spy on format, to see how much work a render does.
vi.mock('date-fns', async (importOriginal) => {
  const dateFns = await importOriginal<typeof DateFns>();
  return { ...dateFns, format: vi.fn(dateFns.format) };
});

const value = new Date(2026, 9, 17);

test.each(['day', 'range'])(
  'the %s calendar recovers when the earliest day is after the latest',
  async (kind) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const calendar = (maxDate: Date) => {
      const props = { minDate: new Date(2026, 9, 20, 12), maxDate, onChange };
      return kind === 'day' ? (
        <Calendar value={value} {...props} />
      ) : (
        <DateRangeCalendar value={{ start: value, end: null }} {...props} />
      );
    };
    const { rerender } = render(calendar(new Date(2026, 9, 16)));

    for (const button of screen.getAllByText(/^\d{1,2}$/)) {
      expect(button).toBeDisabled();
    }

    // The limits compare days, even when the times are in reverse order.
    rerender(calendar(new Date(2026, 9, 20, 8)));
    const available = screen.getByText('20');

    expect(available.tabIndex).toBe(0);

    await user.click(available);

    expect(onChange).toHaveBeenCalledOnce();
  },
);

test.each(['day', 'range'])(
  'the %s calendar keeps a tab stop in the chosen month after reversed limits recover',
  async (kind) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const calendar = (minDate: Date, maxDate: Date) => {
      const props = { minDate, maxDate, onChange };
      return kind === 'day' ? (
        <Calendar value={value} {...props} />
      ) : (
        <DateRangeCalendar value={{ start: value, end: null }} {...props} />
      );
    };
    const { rerender } = render(
      calendar(new Date(2026, 11, 20), new Date(2026, 10, 16)),
    );

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    rerender(calendar(new Date(2026, 10, 1), new Date(2026, 11, 31)));

    const november = screen.getByText('17');

    expect(november).toBeEnabled();

    await user.tab();

    expect(november).toHaveFocus();

    await user.keyboard('{Enter}');

    const picked = new Date(2026, 10, 17);

    expect(onChange).toHaveBeenCalledWith(
      kind === 'day' ? picked : { start: value, end: picked },
    );
  },
);

test.each(['day', 'range'])(
  'a canceled %s click leaves keyboard navigation on the focused day',
  async (kind) => {
    const user = userEvent.setup();
    const props = {
      onChange: vi.fn(),
      onClickCapture: (e: React.MouseEvent) => e.preventDefault(),
    };
    render(
      kind === 'day' ? (
        <Calendar value={value} {...props} />
      ) : (
        <DateRangeCalendar value={{ start: value, end: null }} {...props} />
      ),
    );
    const otherDay = screen.getByText('23');

    await user.click(otherDay);

    expect(otherDay).toHaveFocus();
    expect(props.onChange).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');

    const picked = new Date(2026, 9, 23);

    expect(props.onChange).toHaveBeenCalledWith(
      kind === 'day' ? picked : { start: value, end: picked },
    );

    await user.keyboard('{ArrowRight}');

    expect(screen.getByText('24')).toHaveFocus();
  },
);

test.each(['day', 'range'])(
  'a %s calendar respects canceled clicks and keys',
  async (kind) => {
    const user = userEvent.setup();
    const props = {
      onChange: vi.fn(),
      onKeyDownCapture: (e: React.KeyboardEvent) => e.preventDefault(),
      onClickCapture: (e: React.MouseEvent) => e.preventDefault(),
    };
    render(
      kind === 'day' ? (
        <Calendar value={value} {...props} />
      ) : (
        <DateRangeCalendar value={{ start: value, end: null }} {...props} />
      ),
    );
    const selectedDay = screen.getByText('17');

    await user.click(selectedDay);
    await user.keyboard('{ArrowRight}{Enter}');

    expect(selectedDay).toHaveFocus();
    expect(props.onChange).not.toHaveBeenCalled();

    for (const name of ['Next month', 'Previous month']) {
      await user.click(screen.getByRole('button', { name }));

      expect(screen.getByRole('grid')).toHaveAccessibleName('October 2026');
    }
  },
);

// Voice control users say "click 17", so the name of a day must have the
// number on the button as a word of its own, not "17th".
test.each([
  [undefined, 'Saturday, October 17, 2026, selected'],
  ['en-US', 'Saturday, October 17, 2026, selected'],
  ['nb-NO', 'lørdag 17. oktober 2026, valgt'],
  [enUS, 'Saturday, October 17, 2026, selected'],
  [nb, 'lørdag 17. oktober 2026, valgt'],
])(
  '<Calendar locale={%s} /> names each day with the number it shows',
  (locale, name) => {
    render(<Calendar value={value} locale={locale} />);

    expect(screen.getByRole('gridcell', { name })).toHaveTextContent('17');

    for (const cell of screen.getAllByRole('gridcell')) {
      const words = cell.getAttribute('aria-label')!.split(/[\s,.]+/);

      expect(words).toContain(cell.textContent);
    }
  },
);

test('<Calendar /> does not format every day again when its parent renders', () => {
  const { rerender } = render(<Calendar value={value} />);
  vi.mocked(format).mockClear();

  rerender(<Calendar value={value} />);

  // Only the month name.
  expect(format).toHaveBeenCalledTimes(1);
});

test('<DateRangeCalendar /> does not format every day again when its parent renders', () => {
  const range = { start: value, end: null };
  const { rerender } = render(<DateRangeCalendar value={range} />);
  vi.mocked(format).mockClear();

  rerender(<DateRangeCalendar value={range} />);

  expect(format).toHaveBeenCalledTimes(1);
});

test.each([
  ['<Calendar />', Calendar],
  ['<DateRangeCalendar />', DateRangeCalendar],
] as const)(
  '%s does not look for an allowed day again when its parent renders',
  (_, Component) => {
    const isDateDisabled = vi.fn(() => true);
    const { rerender } = render(<Component isDateDisabled={isDateDisabled} />);
    isDateDisabled.mockClear();

    rerender(<Component isDateDisabled={isDateDisabled} />);

    // The 42 days on screen, and the focused day.
    expect(isDateDisabled).toHaveBeenCalledTimes(43);
  },
);

test('<Calendar /> does not take focus when it mounts', () => {
  render(
    <>
      <input aria-label="Before" autoFocus />
      <Calendar value={value} />
    </>,
  );

  expect(screen.getByLabelText('Before')).toHaveFocus();
});

test('<Calendar autoFocus /> focuses the selected day', () => {
  render(<Calendar value={value} autoFocus />);

  expect(
    screen.getByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  ).toHaveFocus();
});

test('<Calendar autoFocus /> on the page scrolls the focused day into view', () => {
  // Only the date picker's popup focuses without scrolling.
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  // Restored also when an assertion fails.
  onTestFinished(() => focus.mockRestore());
  render(<Calendar value={value} autoFocus />);

  const selected = screen.getByRole('gridcell', {
    name: dayName('Saturday, October 17, 2026'),
  });
  const i = focus.mock.contexts.indexOf(selected);

  expect(i).toBeGreaterThanOrEqual(0);
  expect(focus.mock.calls[i][0]).toBeUndefined();
});

test('<Calendar /> moves focus with the arrow keys', async () => {
  render(<Calendar value={value} />);

  await userEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  );
  await userEvent.keyboard('{ArrowRight}');

  expect(
    screen.getByRole('gridcell', { name: dayName('Sunday, October 18, 2026') }),
  ).toHaveFocus();

  await userEvent.keyboard('{ArrowDown}');

  expect(
    screen.getByRole('gridcell', { name: dayName('Sunday, October 25, 2026') }),
  ).toHaveFocus();
});

test('<DateRangeCalendar /> does not take focus when it mounts', () => {
  render(
    <>
      <input aria-label="Before" autoFocus />
      <DateRangeCalendar value={{ start: value, end: null }} />
    </>,
  );

  expect(screen.getByLabelText('Before')).toHaveFocus();
});

test('<Calendar autoFocus /> lets the arrow keys move away from the selected day', async () => {
  render(<Calendar value={value} autoFocus />);

  await userEvent.keyboard('{ArrowRight}');

  expect(
    screen.getByRole('gridcell', { name: dayName('Sunday, October 18, 2026') }),
  ).toHaveFocus();
});

test('<Calendar /> stays on the shown month when the parent re-renders', async () => {
  const { rerender } = render(<Calendar value={new Date(2026, 9, 17)} />);

  await userEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  );
  await userEvent.keyboard('{PageDown}');

  expect(screen.getByText('November 2026')).toBeInTheDocument();

  // A new Date object for the same day.
  rerender(<Calendar value={new Date(2026, 9, 17)} />);

  expect(screen.getByText('November 2026')).toBeInTheDocument();
});

test('<Calendar /> continues from a value set from outside', async () => {
  const { rerender } = render(<Calendar value={value} />);
  await userEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  );

  rerender(<Calendar value={new Date(2027, 2, 10)} />);

  expect(screen.getByText('March 2027')).toBeInTheDocument();

  await userEvent.keyboard('{ArrowRight}');

  expect(
    screen.getByRole('gridcell', { name: dayName('Thursday, March 11, 2027') }),
  ).toHaveFocus();
});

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

describe('<Calendar />', () => {
  test('names the days in the language of the locale, also for screen readers', () => {
    render(
      <LocaleProvider locale="nb-NO">
        <Calendar value={value} />
      </LocaleProvider>,
    );

    const names = screen
      .getAllByRole('gridcell')
      .map((cell) => cell.getAttribute('aria-label') ?? cell.textContent);

    expect(names).toContain('lørdag 17. oktober 2026, valgt');
    expect(names).toContain('mandag 28. september 2026, utenfor denne måneden');
    expect(screen.getByRole('group', { name: 'Kalender' })).toBeVisible();
  });

  test('shows the month of the value and weekday names', () => {
    render(<Calendar value={value} />);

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
  });

  test('shows the current month and marks today without a value', () => {
    render(<Calendar value={null} />);

    const today = new Date();

    expect(screen.getByText(format(today, 'MMMM yyyy'))).toBeInTheDocument();

    const cell = day(format(today, 'EEEE, MMMM d, y'));

    expect(cell).toHaveAttribute('data-today', 'true');
    expect(cell).toHaveAccessibleName(
      `${format(today, 'EEEE, MMMM d, y')}, today`,
    );
    expect(cell).not.toHaveAttribute('aria-selected');
  });

  test('takes a label, a caption and the first day of the week', () => {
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

  test('calls onChange when a day is clicked', async () => {
    const onChange = vi.fn();
    render(<Calendar value={value} onChange={onChange} />);

    await userEvent.click(day('Tuesday, October 20, 2026'));

    expect(onChange).toHaveBeenCalledWith(new Date(2026, 9, 20));
    expect(day('Tuesday, October 20, 2026')).toHaveFocus();
  });

  test('works without onChange', async () => {
    render(<Calendar value={value} />);

    await userEvent.click(day('Tuesday, October 20, 2026'));
    await userEvent.keyboard('{Enter}');

    expect(day('Tuesday, October 20, 2026')).toHaveFocus();
  });

  test('moves focus with all the navigation keys', async () => {
    render(<Calendar value={value} />);

    await userEvent.click(day('Saturday, October 17, 2026'));
    await userEvent.keyboard('{ArrowLeft}');

    expect(day('Friday, October 16, 2026')).toHaveFocus();

    await userEvent.keyboard('{ArrowUp}');

    expect(day('Friday, October 9, 2026')).toHaveFocus();

    await userEvent.keyboard('{Home}');

    expect(day('Monday, October 5, 2026')).toHaveFocus();

    await userEvent.keyboard('{End}');

    expect(day('Sunday, October 11, 2026')).toHaveFocus();

    await userEvent.keyboard('{PageUp}');

    expect(screen.getByText('September 2026')).toBeInTheDocument();
    expect(day('Friday, September 11, 2026')).toHaveFocus();

    await userEvent.keyboard('{PageDown}');

    expect(day('Sunday, October 11, 2026')).toHaveFocus();

    await userEvent.keyboard('{Shift>}{PageUp}{/Shift}');

    expect(day('Saturday, October 11, 2025')).toHaveFocus();

    await userEvent.keyboard('{Shift>}{PageDown}{/Shift}');

    expect(day('Sunday, October 11, 2026')).toHaveFocus();

    await userEvent.keyboard('a');

    expect(day('Sunday, October 11, 2026')).toHaveFocus();
  });

  test('selects the focused day with Enter and Space', async () => {
    const onChange = vi.fn();
    render(<Calendar value={value} onChange={onChange} />);

    await userEvent.click(day('Saturday, October 17, 2026'));
    onChange.mockClear();

    await userEvent.keyboard('{ArrowRight}{Enter}');

    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 18));

    await userEvent.keyboard('{ArrowRight} ');

    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 19));
  });

  test('skips disabled days with the arrow keys', async () => {
    const onChange = vi.fn();
    const isDateDisabled = (date: Date) => date.getDate() === 18;
    render(
      <Calendar
        value={value}
        onChange={onChange}
        isDateDisabled={isDateDisabled}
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
  });

  test('does not select a day when no day is allowed', async () => {
    const onChange = vi.fn();
    render(
      <Calendar
        value={value}
        onChange={onChange}
        isDateDisabled={() => true}
      />,
    );

    // No day takes focus, so Tab goes past the days.
    expect(screen.getByRole('grid').querySelector('[tabindex="0"]')).toBeNull();

    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{Enter}');

    expect(onChange).not.toHaveBeenCalled();
  });

  test('keeps keyboard focus inside minDate and maxDate', async () => {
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

  test('changes month with the buttons', async () => {
    render(<Calendar value={new Date(2026, 0, 31)} />);

    const { previous, next } = navButtons();
    await userEvent.click(next);

    expect(screen.getByText('February 2026')).toBeInTheDocument();
    expect(day('Saturday, February 28, 2026')).toHaveFocus();

    await userEvent.click(previous);

    expect(screen.getByText('January 2026')).toBeInTheDocument();
    expect(day('Wednesday, January 28, 2026')).toHaveFocus();
  });

  test('keeps focus on the month buttons when used with the keyboard', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Calendar value={new Date(2026, 0, 15)} onChange={onChange} />);

    const { previous, next } = navButtons();
    next.focus();
    await user.keyboard('{Enter}');

    // Focus stays on the button, so the month label tells screen readers
    // that the month changed.
    expect(screen.getByText('February 2026')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(next).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(screen.getByText('March 2026')).toBeInTheDocument();
    expect(next).toHaveFocus();

    previous.focus();
    await user.keyboard(' ');

    expect(screen.getByText('February 2026')).toBeInTheDocument();
    expect(previous).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();

    // Tab goes on to the day that keeps the place in the new month, with
    // no stop on the grid before it. Arrow keys move on from there.
    await user.tab();

    expect(next).toHaveFocus();

    await user.tab();

    expect(day('Sunday, February 15, 2026')).toHaveFocus();

    await user.keyboard('{ArrowRight}');

    expect(day('Monday, February 16, 2026')).toHaveFocus();
  });

  test('does not go past the months of minDate and maxDate', async () => {
    render(
      <Calendar
        value={value}
        minDate={new Date(2026, 8, 20)}
        maxDate={new Date(2026, 10, 10)}
      />,
    );

    const { previous, next } = navButtons();

    expect(previous).not.toHaveAttribute('aria-disabled');

    await userEvent.click(previous);

    expect(screen.getByText('September 2026')).toBeInTheDocument();
    expect(day('Sunday, September 20, 2026')).toHaveFocus();
    // The button shows that there is no month before.
    expect(previous).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(previous);

    expect(screen.getByText('September 2026')).toBeInTheDocument();

    await userEvent.click(next);

    expect(previous).not.toHaveAttribute('aria-disabled');

    await userEvent.click(next);

    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(day('Tuesday, November 10, 2026')).toHaveFocus();
    expect(next).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(next);

    expect(screen.getByText('November 2026')).toBeInTheDocument();
  });

  test('autoFocus focuses today without a value', () => {
    render(<Calendar autoFocus />);

    expect(day(format(new Date(), 'EEEE, MMMM d, y'))).toHaveFocus();
  });

  test('autoFocus focuses again when it turns off and on', () => {
    const { rerender } = render(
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
  });

  test('autoFocus focuses minDate when today is before it', () => {
    const minDate = addDays(new Date(), 40);
    render(<Calendar autoFocus minDate={minDate} />);

    expect(day(format(minDate, 'EEEE, MMMM d, y'))).toHaveFocus();
  });

  test('autoFocus focuses maxDate when the value is after it', () => {
    render(
      <Calendar value={value} maxDate={new Date(2026, 8, 30)} autoFocus />,
    );

    expect(screen.getByText('September 2026')).toBeInTheDocument();
    expect(day('Wednesday, September 30, 2026')).toHaveFocus();
  });

  test('starts keyboard focus on the nearest allowed day', () => {
    // The 17th is disabled. The 18th wins over the 16th.
    const { rerender } = render(
      <Calendar
        value={value}
        isDateDisabled={(date) => date.getDate() === 17}
      />,
    );

    expect(day('Sunday, October 18, 2026')).toHaveAttribute('tabindex', '0');

    // Also when the value changes to a disabled day.
    rerender(
      <Calendar
        value={new Date(2026, 9, 18)}
        isDateDisabled={(date) => date.getDate() >= 17 && date.getDate() <= 18}
      />,
    );

    expect(day('Monday, October 19, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('moves focus to an allowed day when minDate changes', async () => {
    const { rerender } = render(
      <>
        <input aria-label="Other" />
        <Calendar value={value} />
      </>,
    );
    await userEvent.click(day('Saturday, October 17, 2026'));

    rerender(
      <>
        <input aria-label="Other" />
        <Calendar value={value} minDate={new Date(2026, 9, 18)} />
      </>,
    );

    expect(day('Sunday, October 18, 2026')).toHaveFocus();

    // Not when focus is outside the calendar.
    await userEvent.click(screen.getByLabelText('Other'));
    rerender(
      <>
        <input aria-label="Other" />
        <Calendar value={value} minDate={new Date(2026, 9, 20)} />
      </>,
    );

    expect(screen.getByLabelText('Other')).toHaveFocus();
    expect(day('Tuesday, October 20, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('shows the month the user asked for when its first allowed day is far', async () => {
    // Weekends are off. February 28th, 2027 is a Sunday, and March 1st is
    // nearer than February 26th.
    render(
      <Calendar
        value={new Date(2027, 0, 29)}
        isDateDisabled={(date) => date.getDay() === 0 || date.getDay() === 6}
      />,
    );

    await userEvent.click(navButtons().next);

    expect(screen.getByText('February 2027')).toBeInTheDocument();
    expect(day('Friday, February 26, 2027')).toHaveAttribute('tabindex', '0');
  });

  test('shows a month where no day is allowed', async () => {
    const isJuly = (date: Date) => date.getMonth() === 6;
    render(<Calendar value={new Date(2026, 5, 15)} isDateDisabled={isJuly} />);

    await userEvent.click(navButtons().next);

    expect(screen.getByText('July 2026')).toBeInTheDocument();

    await userEvent.click(navButtons().next);

    expect(screen.getByText('August 2026')).toBeInTheDocument();
    expect(day('Saturday, August 15, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('keeps the month on screen when the nearest allowed days tie', () => {
    // October 31st is disabled. The 30th wins over November 1st.
    render(
      <Calendar
        value={new Date(2026, 9, 31)}
        isDateDisabled={(date) => date.getDate() === 31}
      />,
    );

    expect(screen.getByText('October 2026')).toBeInTheDocument();
    expect(day('Friday, October 30, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('moves keyboard focus inside minDate when the value is set before it', () => {
    const minDate = new Date(2026, 10, 3);
    const { rerender } = render(
      <Calendar value={new Date(2026, 10, 10)} minDate={minDate} />,
    );

    rerender(<Calendar value={value} minDate={minDate} />);

    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(day('Tuesday, November 3, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('shows the value within the bounds when no day is allowed', () => {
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

  test('keeps focus on minDate when changing to its month', async () => {
    render(
      <Calendar
        value={new Date(2027, 0, 17)}
        minDate={new Date(2026, 11, 20)}
      />,
    );

    await userEvent.click(navButtons().previous);

    expect(screen.getByText('December 2026')).toBeInTheDocument();
    expect(day('Sunday, December 20, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('shows the month of a date given again after the value was cleared (#190)', async () => {
    const user = userEvent.setup();
    const date = new Date(2026, 9, 17);
    const { rerender } = render(<Calendar value={date} />);
    await user.click(navButtons().next);

    expect(screen.getByText('November 2026')).toBeInTheDocument();

    rerender(<Calendar value={null} />);
    rerender(<Calendar value={new Date(date)} />);

    expect(screen.getByText('October 2026')).toBeInTheDocument();
    expect(day('Saturday, October 17, 2026')).toHaveAttribute('tabindex', '0');
  });
});

describe('<DateRangeCalendar />', () => {
  test('shows a selected range', () => {
    render(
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
  });

  test('shows the month of the end when there is no start', () => {
    render(
      <DateRangeCalendar
        value={{ start: null, end: new Date(2027, 1, 3) }}
        aria-label="Trip"
        weekStartsOn={0}
      />,
    );

    expect(screen.getByRole('group', { name: 'Trip' })).toBeVisible();
    expect(screen.getByText('February 2027')).toBeInTheDocument();
    expect(screen.getByRole('grid').textContent).toMatch(/^Sun/);
  });

  test('shows the current month and today without a value', () => {
    render(<DateRangeCalendar value={null} />);

    const today = new Date();

    expect(screen.getByText(format(today, 'MMMM yyyy'))).toBeInTheDocument();
    expect(day(format(today, 'EEEE, MMMM d, y'))).toHaveAccessibleName(
      `${format(today, 'EEEE, MMMM d, y')}, today`,
    );
  });

  test('picks a start and then an end by clicking', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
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
  });

  test('starts again when the day is before the start', async () => {
    const onChange = vi.fn();
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 10), end: null }}
        onChange={onChange}
      />,
    );

    await userEvent.click(day('Monday, October 5, 2026'));

    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 9, 5),
      end: null,
    });
  });

  test('starts a new range when both ends are set', async () => {
    const onChange = vi.fn();
    render(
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
  });

  test('works without onChange', async () => {
    render(
      <DateRangeCalendar value={{ start: new Date(2026, 9, 10), end: null }} />,
    );

    await userEvent.click(day('Tuesday, October 20, 2026'));

    expect(day('Tuesday, October 20, 2026')).toHaveFocus();
  });

  test('moves focus with all the navigation keys', async () => {
    render(
      <DateRangeCalendar value={{ start: new Date(2026, 9, 17), end: null }} />,
    );

    await tabToDays();
    await userEvent.keyboard('{ArrowRight}');

    expect(day('Sunday, October 18, 2026')).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');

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

  test('selects the focused day with Enter and Space', async () => {
    const onChange = vi.fn();
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 17), end: null }}
        onChange={onChange}
      />,
    );

    await tabToDays();
    await userEvent.keyboard('{ArrowRight}{Enter}');

    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 9, 17),
      end: new Date(2026, 9, 18),
    });

    await userEvent.keyboard('{ArrowRight} ');

    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 9, 17),
      end: new Date(2026, 9, 19),
    });
  });

  test('skips disabled days with the arrow keys', async () => {
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 17), end: null }}
        isDateDisabled={(date) => date.getDate() === 18}
      />,
    );

    expect(day('Sunday, October 18, 2026')).toBeDisabled();

    await tabToDays();
    await userEvent.keyboard('{ArrowRight}');

    expect(day('Monday, October 19, 2026')).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}');

    expect(day('Saturday, October 17, 2026')).toHaveFocus();
  });

  test('does not select a day when no day is allowed', async () => {
    const onChange = vi.fn();
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 17), end: null }}
        onChange={onChange}
        isDateDisabled={() => true}
      />,
    );

    // No day takes focus, so Tab goes past the days.
    expect(screen.getByRole('grid').querySelector('[tabindex="0"]')).toBeNull();

    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{Enter}');

    expect(onChange).not.toHaveBeenCalled();
  });

  test('keeps keyboard focus inside minDate and maxDate', async () => {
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

  test('changes month with the buttons', async () => {
    render(
      <DateRangeCalendar value={{ start: new Date(2026, 0, 31), end: null }} />,
    );

    const { previous, next } = navButtons();
    await userEvent.click(next);

    expect(screen.getByText('February 2026')).toBeInTheDocument();
    expect(day('Saturday, February 28, 2026')).toHaveFocus();

    await userEvent.click(previous);
    await userEvent.click(previous);

    expect(screen.getByText('December 2025')).toBeInTheDocument();
    expect(day('Sunday, December 28, 2025')).toHaveFocus();
  });

  test('keeps focus on the month buttons when used with the keyboard', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 0, 15), end: null }}
        onChange={onChange}
      />,
    );

    const { previous, next } = navButtons();
    next.focus();
    await user.keyboard('{Enter}');

    // Focus stays on the button, so the month label tells screen readers
    // that the month changed.
    expect(screen.getByText('February 2026')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(next).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(screen.getByText('March 2026')).toBeInTheDocument();
    expect(next).toHaveFocus();

    previous.focus();
    await user.keyboard(' ');

    expect(screen.getByText('February 2026')).toBeInTheDocument();
    expect(previous).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();

    // Tab goes on to the day that keeps the place in the new month, with
    // no stop on the grid before it. Arrow keys move on from there.
    await user.tab();

    expect(next).toHaveFocus();

    await user.tab();

    expect(day('Sunday, February 15, 2026')).toHaveFocus();

    await user.keyboard('{ArrowRight}');

    expect(day('Monday, February 16, 2026')).toHaveFocus();
  });

  test('does not go past the months of minDate and maxDate', async () => {
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 17), end: null }}
        minDate={new Date(2026, 8, 20)}
        maxDate={new Date(2026, 10, 10)}
      />,
    );

    const { previous, next } = navButtons();
    await userEvent.click(previous);

    expect(day('Sunday, September 20, 2026')).toHaveFocus();
    expect(previous).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(previous);

    expect(screen.getByText('September 2026')).toBeInTheDocument();

    await userEvent.click(next);

    expect(previous).not.toHaveAttribute('aria-disabled');

    await userEvent.click(next);

    expect(day('Tuesday, November 10, 2026')).toHaveFocus();
    expect(next).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(next);

    expect(screen.getByText('November 2026')).toBeInTheDocument();
  });

  test('keeps focus on maxDate when changing to its month', async () => {
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 6, 17), end: null }}
        maxDate={new Date(2026, 7, 5)}
      />,
    );

    await userEvent.click(navButtons().next);

    expect(screen.getByText('August 2026')).toBeInTheDocument();
    expect(day('Wednesday, August 5, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('keeps focus on minDate when changing to its month', async () => {
    render(
      <DateRangeCalendar
        value={{ start: new Date(2027, 0, 17), end: null }}
        minDate={new Date(2026, 11, 20)}
      />,
    );

    await userEvent.click(navButtons().previous);

    expect(screen.getByText('December 2026')).toBeInTheDocument();
    expect(day('Sunday, December 20, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('starts keyboard focus on minDate when the start is before it', () => {
    render(
      <DateRangeCalendar
        value={{ start: value, end: null }}
        minDate={new Date(2026, 10, 3)}
      />,
    );

    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(day('Tuesday, November 3, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('shows the month the user asked for when its first allowed day is far', async () => {
    render(
      <DateRangeCalendar
        value={{ start: new Date(2027, 0, 29), end: null }}
        isDateDisabled={(date) => date.getDay() === 0 || date.getDay() === 6}
      />,
    );

    await userEvent.click(navButtons().next);

    expect(screen.getByText('February 2027')).toBeInTheDocument();
    expect(day('Friday, February 26, 2027')).toHaveAttribute('tabindex', '0');
  });

  test('shows a month where no day is allowed', async () => {
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 5, 15), end: null }}
        isDateDisabled={(date) => date.getMonth() === 6}
      />,
    );

    await userEvent.click(navButtons().next);

    expect(screen.getByText('July 2026')).toBeInTheDocument();
  });

  test('starts keyboard focus on maxDate when today is after it', () => {
    const maxDate = addDays(new Date(), -40);
    render(<DateRangeCalendar maxDate={maxDate} />);

    expect(day(format(maxDate, 'EEEE, MMMM d, y'))).toHaveAttribute(
      'tabindex',
      '0',
    );
  });

  test('starts keyboard focus on the nearest allowed day', () => {
    render(
      <DateRangeCalendar
        value={{ start: value, end: null }}
        isDateDisabled={(date) => date.getDate() === 17}
      />,
    );

    expect(day('Sunday, October 18, 2026')).toHaveAttribute('tabindex', '0');
  });

  test('follows a value set from outside', async () => {
    const { rerender } = render(
      <DateRangeCalendar value={{ start: new Date(2026, 9, 10), end: null }} />,
    );
    await tabToDays();
    await userEvent.keyboard('{PageDown}');

    expect(screen.getByText('November 2026')).toBeInTheDocument();

    rerender(
      <DateRangeCalendar value={{ start: new Date(2027, 2, 10), end: null }} />,
    );

    expect(screen.getByText('March 2027')).toBeInTheDocument();
    expect(day('Wednesday, March 10, 2027')).toHaveFocus();

    await userEvent.click(navButtons().next);

    expect(screen.getByText('April 2027')).toBeInTheDocument();
    expect(day('Saturday, April 10, 2027')).toHaveFocus();

    rerender(
      <DateRangeCalendar value={{ start: new Date(2027, 5, 10), end: null }} />,
    );
    await userEvent.click(navButtons().previous);

    expect(screen.getByText('May 2027')).toBeInTheDocument();
    expect(day('Monday, May 10, 2027')).toHaveFocus();
  });

  test('changes month from the day of a value set from outside (#189)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <DateRangeCalendar value={{ start: new Date(2026, 0, 31), end: null }} />,
    );
    rerender(
      <DateRangeCalendar value={{ start: new Date(2026, 2, 5), end: null }} />,
    );

    await user.click(navButtons().next);

    expect(screen.getByText('April 2026')).toBeInTheDocument();
    expect(day('Sunday, April 5, 2026')).toHaveFocus();

    rerender(
      <DateRangeCalendar value={{ start: new Date(2026, 6, 31), end: null }} />,
    );
    rerender(
      <DateRangeCalendar value={{ start: new Date(2026, 7, 4), end: null }} />,
    );
    await user.click(navButtons().previous);

    expect(screen.getByText('July 2026')).toBeInTheDocument();
    expect(day('Saturday, July 4, 2026')).toHaveFocus();
  });

  test('autoFocus focuses the start (#189)', () => {
    render(
      <DateRangeCalendar
        value={{ start: new Date(2026, 9, 12), end: new Date(2026, 9, 15) }}
        autoFocus
      />,
    );

    expect(day('Monday, October 12, 2026')).toHaveFocus();
  });
});

test.each([
  ['<Calendar />', <Calendar key="calendar" value={value} />],
  [
    '<DateRangeCalendar />',
    <DateRangeCalendar key="range" value={{ start: value, end: null }} />,
  ],
])('%s moves the today mark at midnight', (_, element) => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(2026, 9, 20, 23, 59));
  try {
    render(element);

    expect(day('Tuesday, October 20, 2026')).toHaveAttribute(
      'data-today',
      'true',
    );

    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000);
    });

    expect(day('Tuesday, October 20, 2026')).not.toHaveAttribute('data-today');
    expect(day('Wednesday, October 21, 2026')).toHaveAttribute(
      'data-today',
      'true',
    );
  } finally {
    vi.useRealTimers();
  }
});

describe('server rendering', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // The server renders on one day, and the browser hydrates on another. That
  // happens with a page rendered at build time, or a server in another time
  // zone.
  async function hydrateLater(element: ReactElement, browserDay: Date) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 20, 12));
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    const serverHtml = container.innerHTML;

    vi.setSystemTime(browserDay);
    const consoleError = vi.spyOn(console, 'error');
    const onRecoverableError = vi.fn();
    await act(async () => {
      hydrateRoot(container, element, { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();

    return { container, serverHtml };
  }

  test.each([
    ['<Calendar />', <Calendar key="calendar" />],
    ['<DateRangeCalendar />', <DateRangeCalendar key="range" />],
  ])(
    '%s without a value shows the month of today after hydration',
    async (_, element) => {
      const { container, serverHtml } = await hydrateLater(
        element,
        new Date(2026, 10, 2, 12),
      );

      // Only the hidden month names that set the width, with a fixed year.
      expect(serverHtml).not.toContain('2026');
      expect(container).toHaveTextContent('November 2026');

      const today = container.querySelector('[data-today="true"]');

      expect(today).toHaveAccessibleName('Monday, November 2, 2026, today');
      expect(today).toHaveAttribute('tabindex', '0');
    },
  );

  test.each([
    ['<Calendar />', <Calendar key="calendar" value={value} />],
    [
      '<DateRangeCalendar />',
      <DateRangeCalendar key="range" value={{ start: value, end: null }} />,
    ],
  ])('%s with a value marks today after hydration', async (_, element) => {
    const { container, serverHtml } = await hydrateLater(
      element,
      new Date(2026, 9, 21, 12),
    );

    expect(serverHtml).not.toContain('data-today');
    expect(container).toHaveTextContent('October 2026');
    // Day keys are the same in every time zone.
    expect(
      container.querySelector('[data-date="2026-10-17"]'),
    ).toHaveAccessibleName(/^Saturday, October 17, 2026, /);
    expect(container.querySelector('[data-today="true"]')).toHaveAccessibleName(
      'Wednesday, October 21, 2026, today',
    );
  });

  test.each([
    ['<Calendar />', <Calendar key="calendar" value={new Date('x')} />],
    [
      '<DateRangeCalendar />',
      <DateRangeCalendar
        key="range"
        value={{ start: new Date('x'), end: null }}
      />,
    ],
  ])(
    '%s with an Invalid Date waits for today, like without a value',
    async (_, element) => {
      const { container, serverHtml } = await hydrateLater(
        element,
        new Date(2026, 10, 2, 12),
      );

      expect(serverHtml).toContain('aria-busy="true"');
      expect(container).toHaveTextContent('November 2026');
      expect(container.querySelector('[aria-selected="true"]')).toBeNull();
    },
  );

  test('keeps the label and caption before today is known', () => {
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

test('<Calendar /> shows the current month for an Invalid Date', () => {
  render(<Calendar value={new Date('x')} />);

  expect(screen.getByText(format(new Date(), 'MMMM yyyy'))).toBeVisible();
  expect(screen.queryByRole('gridcell', { selected: true })).toBeNull();
});

test.each([
  ['start', { start: new Date('x'), end: null }],
  ['end', { start: null, end: new Date('x') }],
  ['start and end', { start: new Date('x'), end: new Date('x') }],
])('<DateRangeCalendar /> ignores an Invalid Date as %s', (_, range) => {
  render(<DateRangeCalendar value={range} />);

  expect(screen.getByText(format(new Date(), 'MMMM yyyy'))).toBeVisible();
  expect(screen.queryByRole('gridcell', { selected: true })).toBeNull();
});

test('<DateRangeCalendar /> keeps the valid end when the start is invalid', () => {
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

test('the types of the locale props are exported from the package', () => {
  // `npx tsc` fails when `DateLocale` or `WeekDay` is not exported.
  const weekStartsOn: WeekDay = 1;
  const locale: DateLocale = 'nb-NO';
  const props: Pick<CalendarProps, 'locale' | 'weekStartsOn'> = {
    locale,
    weekStartsOn,
  };

  expect(props).toEqual({ locale: 'nb-NO', weekStartsOn: 1 });
});

describe.each([
  ['Calendar', Calendar],
  ['DateRangeCalendar', DateRangeCalendar],
] as const)('<%s /> outer element', (_, Component) => {
  test('takes className, style, ref and HTML props', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLDivElement>();
    const onKeyDownCapture = vi.fn();
    render(
      <Component
        ref={ref}
        className="mine"
        style={{ marginTop: 7 }}
        data-testid="calendar"
        id="the-calendar"
        onKeyDownCapture={onKeyDownCapture}
      />,
    );
    const calendar = screen.getByTestId('calendar');

    expect(ref.current).toBe(calendar);
    expect(calendar).toHaveClass('mine');
    expect(calendar.classList.length).toBeGreaterThan(1);
    expect(calendar.style.marginTop).toBe('7px');
    expect(calendar).toHaveAttribute('id', 'the-calendar');
    expect(calendar).toHaveAttribute('role', 'group');

    await user.tab();
    await user.keyboard('{ArrowRight}');

    expect(onKeyDownCapture).toHaveBeenCalled();
  });

  test('puts them on the server HTML too', () => {
    const html = renderToString(
      <Component className="mine" style={{ marginTop: 7 }} data-x="1" />,
    );
    const container = document.createElement('div');
    container.innerHTML = html;
    const calendar = container.firstElementChild as HTMLElement;

    expect(calendar).toHaveAttribute('aria-busy', 'true');
    expect(calendar).toHaveClass('mine');
    expect(calendar.style.marginTop).toBe('7px');
    expect(calendar).toHaveAttribute('data-x', '1');
  });
});

test('<DateRangeCalendar /> tells screen readers that more days can be selected', () => {
  const { unmount } = render(
    <DateRangeCalendar
      value={{ start: new Date(2026, 9, 5), end: new Date(2026, 9, 8) }}
    />,
  );

  expect(screen.getByRole('grid')).toHaveAttribute(
    'aria-multiselectable',
    'true',
  );
  expect(screen.getAllByRole('gridcell', { selected: true })).toHaveLength(4);

  unmount();

  render(<Calendar value={new Date(2026, 9, 5)} />);

  expect(screen.getByRole('grid')).not.toHaveAttribute('aria-multiselectable');
});

test('<Calendar /> moves keyboard focus across days inside a ShadowRoot', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const container = document.createElement('div');
  shadow.append(container);

  const { unmount } = render(<Calendar value={new Date(2026, 9, 10)} />, {
    container,
  });
  try {
    const start = shadow.querySelector<HTMLButtonElement>(
      '[data-date="2026-10-10"]',
    )!;
    start.focus();

    expect(shadow.activeElement).toBe(start);

    await userEvent.keyboard('{ArrowRight}');

    const next = shadow.querySelector<HTMLButtonElement>(
      '[data-date="2026-10-11"]',
    )!;

    expect(shadow.activeElement).toBe(next);
  } finally {
    unmount();
    host.remove();
  }
});

test('<Calendar /> in a ShadowRoot does not steal focus from an outside input when minDate changes', async () => {
  const host = document.createElement('div');
  const outsideInput = document.createElement('input');
  document.body.append(host, outsideInput);
  const shadow = host.attachShadow({ mode: 'open' });
  const container = document.createElement('div');
  shadow.append(container);

  const { rerender, unmount } = render(
    <Calendar value={new Date(2026, 9, 10)} />,
    { container },
  );
  try {
    const start = shadow.querySelector<HTMLButtonElement>(
      '[data-date="2026-10-10"]',
    )!;
    start.focus();
    await userEvent.keyboard('{ArrowRight}');

    outsideInput.focus();

    expect(document.activeElement).toBe(outsideInput);
    expect(shadow.activeElement).toBeNull();

    rerender(
      <Calendar
        value={new Date(2026, 9, 10)}
        minDate={new Date(2026, 9, 15)}
      />,
    );

    expect(document.activeElement).toBe(outsideInput);
  } finally {
    unmount();
    host.remove();
    outsideInput.remove();
  }
});

test('<Calendar /> does not double-render on initial mount with value', () => {
  let renders = 0;
  function Tracked() {
    return (
      <Calendar
        value={new Date(2026, 9, 10)}
        isDateDisabled={() => {
          renders += 1;
          return false;
        }}
      />
    );
  }

  render(<Tracked />);

  // One render pass checks days for one month (<= 42 days); a synchronous
  // re-render on mount checks twice as many.
  expect(renders).toBeLessThanOrEqual(45);
});

// Run it with `TZ=Africa/Cairo` too, where a day in April starts at 01:00.
// `e2e/next/tests/dates.spec.ts` has that zone.
test.each(Array.from({ length: 12 }, (_, month) => month))(
  'gives 42 days, each from its start, in month %i of the year',
  async (month) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Calendar value={new Date(2026, month, 1)} onChange={onChange} />);
    const cells = screen.getAllByRole('gridcell');

    expect(cells).toHaveLength(42);

    await user.click(cells[41]);

    const picked = onChange.mock.lastCall![0];

    expect(picked).toEqual(startOfDay(picked));
  },
);
