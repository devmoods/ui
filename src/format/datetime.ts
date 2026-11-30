import { format, isValid, parseISO } from 'date-fns';

export type DateIsh = Date | string | undefined | null;

// Strings are read as ISO dates. A date only, like "2024-01-15", is that day
// in local time. `new Date()` would read it as midnight UTC, which is the day
// before west of UTC. A number is a time in milliseconds. Returns null for
// missing or invalid dates.
function toDate(date: DateIsh | number): Date | null {
  if (date == null) {
    return null;
  }
  const value =
    typeof date === 'string'
      ? parseISO(date)
      : typeof date === 'number'
        ? new Date(date)
        : date;
  return isValid(value) ? value : null;
}

export interface FormatDateTimeOptions {
  format?: string;
}

export function formatDateTime(
  date: DateIsh,
  options: FormatDateTimeOptions = {},
) {
  const value = toDate(date);
  return value ? format(value, options.format ?? 'yyyy-MM-dd HH:mm') : '';
}

export interface FormatDateOptions {
  format?: string;
}

export function formatDate(date: DateIsh, options: FormatDateOptions = {}) {
  const value = toDate(date);
  return value ? format(value, options.format ?? 'yyyy-MM-dd') : '';
}

export interface FormatTimeOptions {
  seconds?: boolean;
}

export function formatTime(date: DateIsh, options: FormatTimeOptions = {}) {
  const value = toDate(date);
  if (options.seconds) {
    return value ? format(value, 'HH:mm:ss') : '--:--:--';
  }
  return value ? format(value, 'HH:mm') : '--:--';
}

export interface FormatRelativeTimeOptions {
  /** The time to count from. Defaults to the current time. */
  now?: Date | number;
  /** A language tag, like `nb-NO`. Defaults to `en`. */
  locale?: string;
  /**
   * `long` gives `5 minutes ago`, `short` gives `5 min. ago` and `narrow`
   * gives `5m ago`. The words come from the locale.
   */
  style?: Intl.RelativeTimeFormatStyle;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Months and years are counted as 30 and 365 days. Only the time that has
// passed is used, not the calendar, so the text is the same in every time
// zone, on the server too.
const relativeUnits: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * DAY],
  ['month', 30 * DAY],
  ['week', 7 * DAY],
  ['day', DAY],
  ['hour', HOUR],
  ['minute', MINUTE],
];

const relativeFormatCache = new Map<string, Intl.RelativeTimeFormat>();

function relativeTimeFormat(
  locale: string,
  options: Intl.RelativeTimeFormatOptions,
) {
  const cacheKey = `${locale} ${options.style} ${options.numeric}`;
  let formatter = relativeFormatCache.get(cacheKey);
  if (formatter == null) {
    formatter = new Intl.RelativeTimeFormat(locale, options);
    relativeFormatCache.set(cacheKey, formatter);
  }
  return formatter;
}

/**
 * How long ago, or how long until, a time is, like `5 minutes ago`,
 * `in 2 days` or `now`. Less than a minute is `now`. Times that passed are
 * rounded down and times ahead are rounded up, so 1 hour and 50 minutes is
 * `1 hour ago` or `in 2 hours`. Then a time ahead never reads sooner than
 * it is. Returns an empty string for a missing or invalid date or `now`.
 */
export function formatRelativeTime(
  date: DateIsh | number,
  {
    now = Date.now(),
    locale = 'en',
    style = 'long',
  }: FormatRelativeTimeOptions = {},
): string {
  const value = toDate(date);
  const from = new Date(now).getTime();
  if (value == null || Number.isNaN(from)) {
    return '';
  }
  const diff = value.getTime() - from;
  const size = Math.abs(diff);
  const formatter = relativeTimeFormat(locale, { style, numeric: 'always' });
  for (const [index, [unit, unitSize]] of relativeUnits.entries()) {
    if (size < unitSize) {
      continue;
    }
    if (diff < 0) {
      return formatter.format(-Math.floor(size / unitSize), unit);
    }
    const count = Math.ceil(size / unitSize);
    // 23 hours and 59 minutes ahead is `in 1 day`, not `in 24 hours`.
    const larger = relativeUnits[index - 1];
    if (larger && count * unitSize >= larger[1]) {
      return formatter.format(1, larger[0]);
    }
    return formatter.format(count, unit);
  }
  return relativeTimeFormat(locale, { style, numeric: 'auto' }).format(
    0,
    'second',
  );
}
