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

test('formatShortDate writes the date as the locale does', () => {
  expect(formatShortDate(date, undefined)).toBe('2026-10-05');
  expect(formatShortDate(date, 'nb-NO')).toBe('05.10.2026');
  expect(formatShortDate(date, 'en-US')).toBe('10/05/2026');
  expect(formatShortDate(date, 'en-GB')).toBe('05/10/2026');
  expect(formatShortDate(date, 'ja-JP')).toBe('2026/10/05');
});

test('formatShortDate leaves out direction marks', () => {
  expect(formatShortDate(date, 'ar-EG')).toBe('05/10/2026');
});

test('formatShortDate uses the Gregorian calendar, like the grid', () => {
  expect(formatShortDate(date, 'fa-IR')).toBe('2026/10/05');
  expect(formatShortDate(date, 'th-TH')).toBe('05/10/2026');
  expect(formatCalendarText(date, 'month', 'th-TH')).toMatch(/2026$/);
});

test('parseShortDate reads the locale order with any separator', () => {
  expect(parseShortDate('5.10.2026', 'nb-NO')).toEqual(date);
  expect(parseShortDate('05/10/2026', 'nb')).toEqual(date);
  expect(parseShortDate('10/5/2026', 'en-US')).toEqual(date);
  expect(parseShortDate('2026. 10. 5.', 'ko-KR')).toEqual(date);
  expect(parseShortDate('2026-10-05', undefined)).toEqual(date);
});

test('parseShortDate reads ISO dates in every locale', () => {
  expect(parseShortDate('2026-10-05', 'nb-NO')).toEqual(date);
  expect(parseShortDate('2026-10-05', 'en-US')).toEqual(date);
});

test('parseShortDate rejects text that is not a whole date', () => {
  expect(parseShortDate('', 'nb')).toBeNull();
  expect(parseShortDate('5.10', 'nb')).toBeNull();
  expect(parseShortDate('5.10.26', 'nb')).toBeNull();
  expect(parseShortDate('5. okt 2026', 'nb')).toBeNull();
  expect(parseShortDate('30.02.2026', 'nb')).toBeNull();
  expect(parseShortDate('5.13.2026', 'nb')).toBeNull();
  expect(parseShortDate('5-10-2026', undefined)).toBeNull();
});

test('parseShortDate reads years below 100 as written', () => {
  expect(parseShortDate('05.10.0099', 'nb')?.getFullYear()).toBe(99);
});

test('parseShortDate reads back what formatShortDate writes', () => {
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

test('formatShortDate leaves out words, so the date can be edited', () => {
  expect(formatShortDate(date, 'bg')).toBe('05.10.2026');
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

test('getWeekStart follows the region', () => {
  expect(getWeekStart(undefined)).toBe(1);
  expect(getWeekStart('nb-NO')).toBe(1);
  expect(getWeekStart('en')).toBe(0);
  expect(getWeekStart('en-US')).toBe(0);
  expect(getWeekStart('en-GB')).toBe(1);
  expect(getWeekStart('ar-EG')).toBe(6);
  expect(getWeekStart('dv-MV')).toBe(5);
  // A language with no region.
  expect(getWeekStart('zxx')).toBe(1);
});

test('uses12Hours follows the locale', () => {
  expect(uses12Hours(undefined)).toBe(false);
  expect(uses12Hours('nb-NO')).toBe(false);
  expect(uses12Hours('en-US')).toBe(true);
});

test('formatCalendarText uses Intl for a language tag and date-fns otherwise', () => {
  expect(formatCalendarText(date, 'month', 'nb-NO')).toBe('oktober 2026');
  expect(formatCalendarText(date, 'day', 'nb-NO')).toBe(
    'mandag 5. oktober 2026',
  );
  expect(formatCalendarText(date, 'month', undefined)).toBe('October 2026');
  expect(formatCalendarText(date, 'day', enUS)).toBe('Monday, October 5, 2026');
});

test('formatWeekdays keeps short names when one letter would repeat', () => {
  const monday = new Date(2026, 9, 5);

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
});

test('formatWeekdays uses one letter when short names are long', () => {
  // A Monday.
  const monday = new Date(2026, 9, 5);

  expect(formatWeekdays(monday, 'nb-NO')[0]).toBe('man.');
  expect(formatWeekdays(monday, undefined)[0]).toBe('Mon');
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

test('LocaleProvider reads en_US as en-US', () => {
  render(
    <LocaleProvider locale="en_US">
      <DatePicker label="Date" value={date} />
    </LocaleProvider>,
  );

  expect(screen.getByLabelText('Date')).toHaveValue('10/05/2026');
});

test('LocaleProvider gives the defaults for a tag that is not valid', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(
    <LocaleProvider locale="nb-NO,nb;q=0.9">
      <DatePicker label="Date" value={date} />
      <Calendar value={date} />
    </LocaleProvider>,
  );

  expect(screen.getByLabelText('Date')).toHaveValue('2026-10-05');
  expect(warn).toHaveBeenCalledWith(
    expect.stringContaining('"nb-NO,nb;q=0.9" is not a language tag'),
  );

  warn.mockRestore();
});

test('a locale prop reads en_US as en-US', () => {
  render(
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
});

test('a locale prop that is not valid gives the defaults, also inside a provider', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(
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

  warn.mockRestore();
});

test('an empty locale prop gives the defaults', () => {
  render(
    <LocaleProvider locale="en-US">
      <Calendar value={date} locale="" />
    </LocaleProvider>,
  );

  expect(screen.getByRole('grid').textContent).toMatch(/^Mon/);
});

test('useLocale is undefined without a provider', () => {
  function Show() {
    return <>{useLocale() ?? 'none'}</>;
  }
  const { rerender } = render(<Show />);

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

test('<DatePicker /> shows and reads dates in the locale from LocaleProvider', async () => {
  const user = userEvent.setup();
  render(<NorwegianDatePicker />);
  const input = screen.getByLabelText('Dato');

  expect(input).toHaveValue('05.10.2026');

  await user.click(input);

  expect(screen.getByText('oktober 2026')).toBeInTheDocument();
  expect(screen.getByRole('grid').textContent).toMatch(/^man/);

  await user.clear(input);
  await user.type(input, '7.11.2026{Enter}');

  expect(screen.getByRole('status')).toHaveTextContent('Sat Nov 07 2026');
  expect(input).toHaveValue('07.11.2026');
});

test('a locale prop wins over LocaleProvider', () => {
  render(
    <LocaleProvider locale="nb-NO">
      <DatePicker label="Date" value={date} locale="en-US" />
      <Money value={1234.5} currency="USD" locale="en-US" />
    </LocaleProvider>,
  );

  expect(screen.getByLabelText('Date')).toHaveValue('10/05/2026');
  expect(screen.getByText('$1,234.50')).toBeInTheDocument();
});

test('<DatePicker /> with a date-fns locale uses its date format', () => {
  render(<DatePicker label="Date" value={date} locale={enUS} />);

  expect(screen.getByLabelText('Date')).toHaveValue('10/05/2026');
});

test('<Calendar /> starts the week on the locale first day', () => {
  render(
    <LocaleProvider locale="en-US">
      <Calendar value={date} aria-label="One" />
      <DateRangeCalendar value={{ start: date, end: null }} aria-label="Two" />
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
});

test('<Calendar weekStartsOn /> wins over the locale', () => {
  render(
    <LocaleProvider locale="en-US">
      <Calendar value={date} weekStartsOn={1} />
    </LocaleProvider>,
  );

  expect(screen.getByRole('grid').textContent).toMatch(/^Mon/);
});

test('<TimePicker /> uses AM and PM when the locale does', () => {
  const { rerender } = render(
    <LocaleProvider locale="en-US">
      <TimePicker label="Time" value="14:30" />
    </LocaleProvider>,
  );

  expect(screen.getByLabelText('Time')).toHaveValue('2:30 PM');

  rerender(
    <LocaleProvider locale="en-US">
      <TimePicker label="Time" value="14:30" use12Hour={false} />
    </LocaleProvider>,
  );

  expect(screen.getByLabelText('Time')).toHaveValue('14:30');
});

test('<TimePicker locale /> wins over LocaleProvider', () => {
  render(
    <LocaleProvider locale="nb-NO">
      <TimePicker label="Time" value="14:30" locale="en-US" />
    </LocaleProvider>,
  );

  expect(screen.getByLabelText('Time')).toHaveValue('2:30 PM');
});

test('<Money /> uses the locale from LocaleProvider', () => {
  render(
    <LocaleProvider locale="de-DE">
      <Money value={1234.5} currency="EUR" />
    </LocaleProvider>,
  );

  expect(screen.getByText('1.234,50 €')).toBeInTheDocument();
});
