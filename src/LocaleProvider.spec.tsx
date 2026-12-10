import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { enUS } from 'date-fns/locale';
import { useState } from 'react';

import { Calendar, DateRangeCalendar } from './Calendar';
import {
  formatCalendarText,
  formatShortDate,
  formatWeekdays,
  getWeekStart,
  parseShortDate,
  uses12Hours,
} from './dateLocale';
import { DatePicker } from './DatePicker';
import { formatCurrency } from './format/currency';
import { LocaleProvider, useLocale } from './LocaleProvider';
import { Money } from './Money';
import { dayName } from './testDayName';
import { TimePicker } from './TimePicker';

const date = new Date(2026, 9, 5);

test('formatShortDate formats per locale, strips marks and words, and uses Gregorian', () => {
  expect(formatShortDate(date, undefined)).toBe('2026-10-05');
  expect(formatShortDate(date, 'nb-NO')).toBe('05.10.2026');
  expect(formatShortDate(date, 'en-US')).toBe('10/05/2026');
  expect(formatShortDate(date, 'en-GB')).toBe('05/10/2026');
  expect(formatShortDate(date, 'ja-JP')).toBe('2026/10/05');
  // Leaves out direction marks and words so the date can be edited.
  expect(formatShortDate(date, 'ar-EG')).toBe('05/10/2026');
  expect(formatShortDate(date, 'bg')).toBe('05.10.2026');
  // Uses the Gregorian calendar, like the grid.
  expect(formatShortDate(date, 'fa-IR')).toBe('2026/10/05');
  expect(formatShortDate(date, 'th-TH')).toBe('05/10/2026');
  expect(formatCalendarText(date, 'month', 'th-TH')).toMatch(/2026$/);
});

test('parseShortDate reads locale order, ISO, low years, rejects invalid text, and round-trips', () => {
  // Locale order with any separator.
  expect(parseShortDate('5.10.2026', 'nb-NO')).toEqual(date);
  expect(parseShortDate('05/10/2026', 'nb')).toEqual(date);
  expect(parseShortDate('10/5/2026', 'en-US')).toEqual(date);
  expect(parseShortDate('2026. 10. 5.', 'ko-KR')).toEqual(date);
  expect(parseShortDate('2026-10-05', undefined)).toEqual(date);

  // ISO dates work in every locale.
  expect(parseShortDate('2026-10-05', 'nb-NO')).toEqual(date);
  expect(parseShortDate('2026-10-05', 'en-US')).toEqual(date);

  // Years below 100 are read as written.
  expect(parseShortDate('05.10.0099', 'nb')?.getFullYear()).toBe(99);

  // Rejects text that is not a whole valid date.
  expect(parseShortDate('', 'nb')).toBeNull();
  expect(parseShortDate('5.10', 'nb')).toBeNull();
  expect(parseShortDate('5.10.26', 'nb')).toBeNull();
  expect(parseShortDate('5. okt 2026', 'nb')).toBeNull();
  expect(parseShortDate('30.02.2026', 'nb')).toBeNull();
  expect(parseShortDate('5.13.2026', 'nb')).toBeNull();
  expect(parseShortDate('5-10-2026', undefined)).toBeNull();

  // Reads back what formatShortDate writes across supported locales.
  const locales = Intl.DateTimeFormat.supportedLocalesOf(
    'af ar-EG bg bn cs da de-DE el en-US en-GB es fa-IR fi fr-FR he-IL hi-IN hu hy id it ja-JP ka kk ko-KR ky lt lv mk mn nb-NO nl pl pt-BR pt-PT ro ru sk sr sv sw th-TH tr uk uz vi zh-CN zh-TW'.split(
      ' ',
    ),
  );
  expect(locales.length).toBeGreaterThan(40);
  for (const locale of locales) {
    for (const day of [date, new Date(2026, 0, 31), new Date(1999, 11, 9)]) {
      const text = formatShortDate(day, locale);
      expect(parseShortDate(text, locale), `${locale}: ${text}`).toEqual(day);
    }
  }
});

test('parseShortDate reads year, day, month in ky, not as ISO', () => {
  // Kyrgyz wrote year, day, month until ICU 79 (Node 26). Fake that order,
  // so the test does not depend on the ICU version.
  const formatToParts = Intl.DateTimeFormat.prototype.formatToParts;
  const spy = vi
    .spyOn(Intl.DateTimeFormat.prototype, 'formatToParts')
    .mockImplementation(function (this: Intl.DateTimeFormat, value) {
      const parts = formatToParts.call(this, value);
      if (this.resolvedOptions().locale !== 'ky') {
        return parts;
      }
      const part = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((p) => p.type === type)!;
      const dash = { type: 'literal', value: '-' } as const;
      return [part('year'), dash, part('day'), dash, part('month')];
    });
  try {
    expect(formatShortDate(date, 'ky')).toBe('2026-05-10');
    expect(parseShortDate('2026-05-10', 'ky')).toEqual(date);
  } finally {
    spy.mockRestore();
  }
});

test('dateLocale helpers follow locale conventions for week start, clock, text, and weekdays', () => {
  expect(getWeekStart(undefined)).toBe(1);
  expect(getWeekStart('nb-NO')).toBe(1);
  expect(getWeekStart('en')).toBe(0);
  expect(getWeekStart('en-US')).toBe(0);
  expect(getWeekStart('en-GB')).toBe(1);
  expect(getWeekStart('ar-EG')).toBe(6);
  expect(getWeekStart('dv-MV')).toBe(5);
  // A language with no region.
  expect(getWeekStart('zxx')).toBe(1);

  expect(uses12Hours(undefined)).toBe(false);
  expect(uses12Hours('nb-NO')).toBe(false);
  expect(uses12Hours('en-US')).toBe(true);

  expect(formatCalendarText(date, 'month', 'nb-NO')).toBe('oktober 2026');
  expect(formatCalendarText(date, 'day', 'nb-NO')).toBe(
    'mandag 5. oktober 2026',
  );
  expect(formatCalendarText(date, 'month', undefined)).toBe('October 2026');
  expect(formatCalendarText(date, 'day', enUS)).toBe('Monday, October 5, 2026');

  const monday = new Date(2026, 9, 5);
  // Keeps short names when one letter would repeat.
  expect(formatWeekdays(monday, 'da')).toEqual([
    'man.',
    'tirs.',
    'ons.',
    'tors.',
    'fre.',
    'lør.',
    'søn.',
  ]);
  expect(formatWeekdays(monday, 'pl')[6]).toBe('niedz.');
  expect(formatWeekdays(monday, 'nb-NO')[0]).toBe('man.');
  expect(formatWeekdays(monday, undefined)[0]).toBe('Mon');
  // Uses one letter when short names are long.
  expect(formatWeekdays(monday, 'ar-EG')).toEqual([
    'ن',
    'ث',
    'ر',
    'خ',
    'ج',
    'س',
    'ح',
  ]);
});

test('LocaleProvider and useLocale normalize tags, handle invalid or empty tags, and default to undefined', () => {
  function Show() {
    return <>{useLocale() ?? 'none'}</>;
  }
  const { rerender, unmount } = render(<Show />);
  expect(screen.getByText('none')).toBeInTheDocument();

  rerender(
    <LocaleProvider locale="de-DE">
      <Show />
    </LocaleProvider>,
  );
  expect(screen.getByText('de-DE')).toBeInTheDocument();

  rerender(
    <LocaleProvider locale={undefined}>
      <Show />
    </LocaleProvider>,
  );
  expect(screen.getByText('none')).toBeInTheDocument();
  unmount();

  // Normalizes en_US on provider.
  const first = render(
    <LocaleProvider locale="en_US">
      <DatePicker label="Date" value={date} />
    </LocaleProvider>,
  );
  expect(screen.getByLabelText('Date')).toHaveValue('10/05/2026');
  first.unmount();

  // Normalizes en_US on component locale props inside another provider.
  const second = render(
    <LocaleProvider locale="nb-NO">
      <DatePicker label="Date" value={date} locale="en_US" />
      <Calendar value={date} locale="en_US" aria-label="One" />
      <DateRangeCalendar
        value={{ start: date, end: null }}
        locale="en_US"
        aria-label="Two"
      />
      <TimePicker label="Time" value="14:30" locale="en_US" />
      <Money value={1234.5} currency="USD" locale="en_US" />
    </LocaleProvider>,
  );
  expect(screen.getByLabelText('Date')).toHaveValue('10/05/2026');
  const [one, two] = screen.getAllByRole('grid');
  expect(one.textContent).toMatch(/^Sun/);
  expect(two.textContent).toMatch(/^Sun/);
  expect(
    screen.getAllByRole('gridcell', {
      name: dayName('Monday, October 5, 2026'),
    }),
  ).toHaveLength(2);
  expect(screen.getByLabelText('Time')).toHaveValue('2:30 PM');
  expect(screen.getByText('$1,234.50')).toBeInTheDocument();
  second.unmount();

  // Invalid tags on provider and props fall back to defaults and warn once per tag.
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const invalidProvider = render(
      <LocaleProvider locale="nb-NO,nb;q=0.9">
        <DatePicker label="Date" value={date} />
        <Calendar value={date} />
      </LocaleProvider>,
    );
    expect(screen.getByLabelText('Date')).toHaveValue('2026-10-05');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('"nb-NO,nb;q=0.9" is not a language tag'),
    );
    invalidProvider.unmount();

    warn.mockClear();
    const invalidProp = render(
      <LocaleProvider locale="en-US">
        <DatePicker label="Date" value={date} locale="en US" />
        <Calendar value={date} locale="en US" />
        <TimePicker label="Time" value="14:30" locale="en US" />
        <Money value={1234.5} currency="USD" locale="en US" />
      </LocaleProvider>,
    );
    expect(screen.getByLabelText('Date')).toHaveValue('2026-10-05');
    expect(screen.getByRole('grid').textContent).toMatch(/^Mon/);
    expect(screen.getByLabelText('Time')).toHaveValue('14:30');
    // Money without a locale. Not by text, as that changes the spaces in it.
    const money = formatCurrency(1234.5, { currency: 'USD' });
    expect(
      screen.getByText((_, node) => node?.textContent === money),
    ).toBeInTheDocument();
    // Once for the tag, not once per component.
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('"en US" is not a language tag'),
    );
    invalidProp.unmount();
  } finally {
    warn.mockRestore();
  }

  // Empty locale prop gives defaults.
  render(
    <LocaleProvider locale="en-US">
      <Calendar value={date} locale="" />
    </LocaleProvider>,
  );
  expect(screen.getByRole('grid').textContent).toMatch(/^Mon/);
});

function NorwegianDatePicker() {
  const [value, setValue] = useState<Date | null>(date);
  return (
    <LocaleProvider locale="nb-NO">
      <DatePicker label="Dato" value={value} onChange={setValue} />
      <output>{value?.toDateString()}</output>
    </LocaleProvider>
  );
}

test('<DatePicker /> shows and reads dates in the locale from LocaleProvider or date-fns locale', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<NorwegianDatePicker />);
  const input = screen.getByLabelText('Dato');
  expect(input).toHaveValue('05.10.2026');

  await user.click(input);
  expect(screen.getByText('oktober 2026')).toBeInTheDocument();
  expect(screen.getByRole('grid').textContent).toMatch(/^man/);

  await user.clear(input);
  await user.type(input, '7.11.2026{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('Sat Nov 07 2026');
  expect(input).toHaveValue('07.11.2026');
  unmount();

  render(<DatePicker label="Date" value={date} locale={enUS} />);
  expect(screen.getByLabelText('Date')).toHaveValue('10/05/2026');
});

test('Calendar, DateRangeCalendar, TimePicker, and Money follow LocaleProvider and respect overrides', () => {
  const first = render(
    <LocaleProvider locale="en-US">
      <Calendar value={date} aria-label="One" />
      <DateRangeCalendar value={{ start: date, end: null }} aria-label="Two" />
      <TimePicker label="Time" value="14:30" />
    </LocaleProvider>,
  );
  const [one, two] = screen.getAllByRole('grid');
  expect(one.textContent).toMatch(/^Sun/);
  expect(two.textContent).toMatch(/^Sun/);
  expect(
    screen.getAllByRole('gridcell', {
      name: dayName('Monday, October 5, 2026'),
    }),
  ).toHaveLength(2);
  expect(screen.getByLabelText('Time')).toHaveValue('2:30 PM');

  first.rerender(
    <LocaleProvider locale="en-US">
      <Calendar value={date} weekStartsOn={1} />
      <TimePicker label="Time" value="14:30" use12Hour={false} />
    </LocaleProvider>,
  );
  expect(screen.getByRole('grid').textContent).toMatch(/^Mon/);
  expect(screen.getByLabelText('Time')).toHaveValue('14:30');
  first.unmount();

  // Locale prop wins over LocaleProvider across components.
  const second = render(
    <LocaleProvider locale="nb-NO">
      <DatePicker label="Date" value={date} locale="en-US" />
      <TimePicker label="Time" value="14:30" locale="en-US" />
      <Money value={1234.5} currency="USD" locale="en-US" />
    </LocaleProvider>,
  );
  expect(screen.getByLabelText('Date')).toHaveValue('10/05/2026');
  expect(screen.getByLabelText('Time')).toHaveValue('2:30 PM');
  expect(screen.getByText('$1,234.50')).toBeInTheDocument();
  second.unmount();

  // Money uses LocaleProvider when no locale prop is given.
  render(
    <LocaleProvider locale="de-DE">
      <Money value={1234.5} currency="EUR" />
    </LocaleProvider>,
  );
  expect(screen.getByText('1.234,50 €')).toBeInTheDocument();
});
