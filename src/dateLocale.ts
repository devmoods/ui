import { addDays, format, type Locale } from 'date-fns';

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

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function dateTimeFormat(locale: string, options: Intl.DateTimeFormatOptions) {
  const cacheKey = `${locale} ${JSON.stringify(options)}`;
  let formatter = formatterCache.get(cacheKey);
  if (formatter == null) {
    // The calendar grid is Gregorian. Some locales, like `fa-IR` and
    // `th-TH`, use another calendar by default.
    formatter = new Intl.DateTimeFormat(locale, {
      calendar: 'gregory',
      ...options,
    });
    formatterCache.set(cacheKey, formatter);
  }
  return formatter;
}

const calendarText = {
  month: ['MMMM yyyy', { month: 'long', year: 'numeric' }],
  day: ['PPP', { dateStyle: 'long' }],
} as const;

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
  return format(date, pattern, { locale });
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

const shortDate: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  numberingSystem: 'latn',
};

/**
 * A date as the locale writes it, like `20.10.2026` for `nb` or `10/20/2026`
 * for `en-US`. Without a locale it is `2026-10-20`.
 */
export function formatShortDate(date: Date, locale: string | undefined) {
  if (!locale) {
    return format(date, 'yyyy-MM-dd');
  }
  // Only numbers and separators, so the text can be read back. Words, like
  // `г.` for year in `bg`, are left out. Direction marks, which `ar` puts
  // around the separators, mix up the order of the numbers in a text field.
  return dateTimeFormat(locale, shortDate)
    .formatToParts(date)
    .map((part) =>
      part.type === 'literal' && /\p{L}/u.test(part.value) ? ' ' : part.value,
    )
    .join('')
    .replace(/[\u200e\u200f\u061c]/g, '')
    .trim();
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
