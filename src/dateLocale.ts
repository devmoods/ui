import { addDays, format, type Locale } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';

import { dateTimeFormat, formatShortDate, shortDate } from './format/intl';

export { formatShortDate };

/** A date-fns locale, or a language tag like `nb-NO`. */
export type DateLocale = Locale | string;

export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** The language tag of a locale, like `nb` or `en-US`. */
export function localeCode(locale: DateLocale | undefined) {
  return typeof locale === 'string' ? locale : locale?.code;
}

/**
 * The date, or `null` for a missing date or an Invalid Date, like
 * `new Date('not a date')`. Formatting an Invalid Date throws.
 */
export function validDate(date: Date | null | undefined) {
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

/** A day in a form, like `2026-10-20`, or an empty text without one. */
export function toFormDate(date: Date | null | undefined) {
  const day = validDate(date);
  return day ? formatShortDate(day, undefined) : '';
}

const calendarText = {
  month: ['MMMM yyyy', { month: 'long', year: 'numeric' }],
  // The name of a day button, like "Saturday, October 17, 2026". The day
  // is a number, not "17th", so the name has the number on the button as
  // a word, and voice control users can say "click 17".
  day: [null, { dateStyle: 'full' }],
} as const;

// The full date of a date-fns locale, with `d` for the ordinal `do`. Text
// in quotes is left as it is.
function fullDatePattern(locale: Locale = enUS) {
  return locale
    .formatLong!.date({ width: 'full' })
    .replace(/('[^']*')|do/g, (match, quoted?: string) => quoted ?? 'd');
}

/**
 * Text in the calendar: the month and the label of a day. A language tag
 * uses `Intl`, which knows every language without loading locale data. A
 * date-fns locale, or none, uses date-fns.
 */
export function formatCalendarText(
  date: Date,
  kind: keyof typeof calendarText,
  locale: DateLocale | undefined,
) {
  const [pattern, options] = calendarText[kind];
  if (typeof locale === 'string') {
    return dateTimeFormat(locale, options).format(date);
  }
  return format(date, pattern ?? fullDatePattern(locale), { locale });
}

/** Short names of the seven days from `start`, like `Mon` or `man.`. */
export function formatWeekdays(start: Date, locale: DateLocale | undefined) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  if (typeof locale !== 'string') {
    return days.map((date) => format(date, 'EEE', { locale }));
  }
  const short = days.map((date) =>
    dateTimeFormat(locale, { weekday: 'short' }).format(date),
  );
  if (short.every((name) => name.length <= 4)) {
    return short;
  }
  // Short names in some languages, like Arabic, are whole words that do
  // not fit above a day. Then use one letter, but only when no two days get
  // the same letter. Otherwise keep the short names, and CSS cuts them.
  const narrow = days.map((date) =>
    dateTimeFormat(locale, { weekday: 'narrow' }).format(date),
  );
  return new Set(narrow).size === 7 ? narrow : short;
}

// The order of day, month and year in the locale's short date, like
// `['day', 'month', 'year']` for `nb`.
function dateOrder(locale: string | undefined) {
  if (!locale) {
    return ['year', 'month', 'day'];
  }
  return dateTimeFormat(locale, shortDate)
    .formatToParts(new Date(2000, 0, 2))
    .map((part) => part.type)
    .filter((type) => type === 'day' || type === 'month' || type === 'year');
}

/**
 * Reads a typed date. The three numbers are read in the locale's order, so
 * any separator works: `5.3.2026` and `05/03/2026` are the same in `nb`. When
 * the first number has four digits it is read as an ISO date, like
 * `2026-03-05`, unless the locale itself starts with the year.
 */
export function parseShortDate(text: string, locale: string | undefined) {
  const numbers = text.match(/\d+/g);
  if (!numbers || numbers.length !== 3 || /\p{L}/u.test(text)) {
    return null;
  }
  const localeOrder = dateOrder(locale);
  // `ky` writes year, day, month, so its own dates are not ISO.
  const order =
    numbers[0].length === 4 && localeOrder[0] !== 'year'
      ? ['year', 'month', 'day']
      : localeOrder;
  const parts = Object.fromEntries(order.map((type, i) => [type, numbers[i]]));
  if (parts.year?.length !== 4) {
    return null;
  }
  const year = Number(parts.year);
  const month = Number(parts.month) - 1;
  const day = Number(parts.day);
  const date = new Date(0, 0, 1);
  // Not `new Date(year, …)`, which reads years below 100 as 19xx.
  date.setFullYear(year, month, day);
  // Dates that do not exist, like 30 February, roll over to the next month.
  if (date.getMonth() !== month || date.getDate() !== day) {
    return null;
  }
  return date;
}

/**
 * Reads a typed range of two dates, like `1.10.2026 – 5.10.2026`. The first
 * three numbers are the start and the next three the end, so any text can
 * be between them, like `-` or `to`. One date is a range of one day. Dates
 * in the wrong order are swapped. Gives `null` for text that is not a range.
 */
export function parseShortDateRange(text: string, locale: string | undefined) {
  const numbers = [...text.matchAll(/\d+/g)];
  if (numbers.length !== 3 && numbers.length !== 6) {
    return null;
  }
  const third = numbers[2];
  const first = parseShortDate(
    text.slice(0, third.index + third[0].length),
    locale,
  );
  if (!first) {
    return null;
  }
  if (numbers.length === 3) {
    // Text after the date, like a `–` left from the range before.
    return /\p{L}/u.test(text.slice(third.index))
      ? null
      : { start: first, end: first };
  }
  const second = parseShortDate(text.slice(numbers[3].index), locale);
  if (!second) {
    return null;
  }
  return second < first
    ? { start: second, end: first }
    : { start: first, end: second };
}

// Where the week does not start on Monday, from CLDR. A fixed list, so the
// server and every browser agree.
const weekStartByRegion: Record<string, WeekDay> = {};

for (const region of 'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'.split(
  ' ',
)) {
  weekStartByRegion[region] = 0;
}
for (const region of 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'.split(' ')) {
  weekStartByRegion[region] = 6;
}
weekStartByRegion.MV = 5;

/** The first day of the week in the locale. 0 is Sunday, 1 is Monday. */
export function getWeekStart(locale: string | undefined): WeekDay {
  if (!locale) {
    return 1;
  }
  const region = new Intl.Locale(locale).maximize().region ?? '';
  return weekStartByRegion[region] ?? 1;
}

/** Whether the locale writes time with AM and PM. */
export function uses12Hours(locale: string | undefined) {
  if (!locale) {
    return false;
  }
  const { hourCycle } = dateTimeFormat(locale, {
    hour: 'numeric',
  }).resolvedOptions();
  return hourCycle === 'h11' || hourCycle === 'h12';
}

/** Day periods are `'AM'` (before noon) or `'PM'` (from noon). */
export type DayPeriod = 'AM' | 'PM';

export interface DayPeriods {
  /** The names, like `AM` and `PM`, or `오전` and `오후` in `ko`. */
  names: Record<DayPeriod, string>;
  /** Whether the name comes before the time, like `오후 2:30`. */
  first: boolean;
  /** What goes between the name and the time: a space or nothing. */
  separator: string;
}

const englishDayPeriods: DayPeriods = {
  names: { AM: 'AM', PM: 'PM' },
  first: false,
  separator: ' ',
};

const dayPeriodCache = new Map<string, DayPeriods>();

// Direction marks, which `ar` and others put around words and numbers.
const directionMarks = /[‎‏؜]/g;

/**
 * How the locale writes a 12-hour time: the names of AM and PM, and where
 * they go. Without a locale it is `2:30 PM`.
 */
export function getDayPeriods(locale: string | undefined): DayPeriods {
  if (!locale) {
    return englishDayPeriods;
  }
  let periods = dayPeriodCache.get(locale);
  if (periods == null) {
    const formatter = dateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      hourCycle: 'h12',
      numberingSystem: 'latn',
    });
    const partsAt = (hour: number) =>
      formatter.formatToParts(new Date(2000, 0, 1, hour));

    // Browsers and Node can differ in the kind of space, like a narrow
    // no-break space in `2:30 PM`. A plain space is the same everywhere, so
    // the server and the browser render the same text.
    const clean = (text: string) =>
      text.replace(directionMarks, '').replace(/\s+/g, ' ').trim();

    const nameIn = (parts: Intl.DateTimeFormatPart[]) =>
      clean(parts.find((part) => part.type === 'dayPeriod')?.value ?? '');

    const pmParts = partsAt(14);
    const am = nameIn(partsAt(9));
    const pm = nameIn(pmParts);
    const types = pmParts.map((part) => part.type);
    const periodIndex = types.indexOf('dayPeriod');
    const hourIndex = types.indexOf('hour');
    const minuteIndex = types.indexOf('minute');
    const first = periodIndex < hourIndex;
    const between = first
      ? pmParts.slice(periodIndex + 1, hourIndex)
      : pmParts.slice(minuteIndex + 1, periodIndex);
    periods =
      am && pm && am !== pm
        ? {
            names: { AM: am, PM: pm },
            first,
            separator: between.some((part) =>
              /\s/.test(part.value.replace(directionMarks, '')),
            )
              ? ' '
              : '',
          }
        : englishDayPeriods;
    dayPeriodCache.set(locale, periods);
  }
  return periods;
}

/**
 * A 12-hour time as the locale writes it, like `2:30 PM` or `오후 2:30`. The
 * hour has no leading zero.
 */
export function formatTime12(
  hours: number,
  minutes: number,
  seconds: number | null,
  periods: DayPeriods,
) {
  const pad = (value: number) => String(value).padStart(2, '0');
  let time = `${hours % 12 || 12}:${pad(minutes)}`;
  if (seconds != null) {
    time += `:${pad(seconds)}`;
  }
  const name = periods.names[hours >= 12 ? 'PM' : 'AM'];
  return periods.first
    ? `${name}${periods.separator}${time}`
    : `${time}${periods.separator}${name}`;
}

// Lower case, without spaces, dots and direction marks, so `P. M.` is `pm`.
function normalizePeriod(text: string) {
  return text.toLowerCase().replace(directionMarks, '').replace(/[\s.]/g, '');
}

/**
 * Reads a typed time, like `14:30`, `2:30 pm`, `9a`, `7.15` or `오후 2:30`.
 * The period can be the locale's name, or `AM`/`PM`/`A`/`P` in any case,
 * with or without dots, before or after the time. Returns the time in 24
 * hours, or `null` when the text is not a time.
 */
export function parseTypedTime(
  text: string,
  periods: DayPeriods,
): { hours: number; minutes: number; seconds: number } | null {
  // A `:` at the end is allowed, as in `14:` when typing stopped halfway.
  const match = /^(\D*?)(\d+(?:\s*[:.]\s*\d+){0,2}(?:\s*:)?)(\D*)$/.exec(
    text.trim(),
  );
  if (!match) {
    return null;
  }
  const [, before, time, after] = match;
  const periodText = normalizePeriod(before + after);
  if (normalizePeriod(before) && normalizePeriod(after)) {
    return null;
  }
  let period: DayPeriod | null = null;
  if (periodText) {
    const known: Record<string, DayPeriod> = {
      a: 'AM',
      am: 'AM',
      p: 'PM',
      pm: 'PM',
      [normalizePeriod(periods.names.AM)]: 'AM',
      [normalizePeriod(periods.names.PM)]: 'PM',
    };
    period = known[periodText] ?? null;
    if (!period) {
      return null;
    }
  }

  const [hourText, minuteText = '0', secondText = '0'] =
    time.split(/\s*[:.]\s*/);
  let hours = Number(hourText);
  const minutes = Number(minuteText);
  const seconds = Number(secondText);

  if (period) {
    if (hours < 1 || hours > 12) {
      return null;
    }
    hours = (hours % 12) + (period === 'PM' ? 12 : 0);
  }
  if (hours > 23 || minutes > 59 || seconds > 59) {
    return null;
  }
  return { hours, minutes, seconds };
}
