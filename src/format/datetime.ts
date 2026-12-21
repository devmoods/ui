import { differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

import {
  clockTimeIn,
  dateTimeFormat,
  formatShortDate,
  isDateOnly,
  isInstant,
  shortDate,
  toTimeZone,
} from './intl.js';
import { intlLocales, toLanguageTag } from './languageTag.js';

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

// The time zone to show a date in. A clock time, like `2026-10-20T14:30`,
// is shown as written, in every time zone.
function timeZoneFor(date: DateIsh | number, timeZone: string | undefined) {
  return date != null && isInstant(date) ? toTimeZone(timeZone) : undefined;
}

type DateStyle = NonNullable<Intl.DateTimeFormatOptions['dateStyle']>;
type TimeStyle = NonNullable<Intl.DateTimeFormatOptions['timeStyle']>;

// The time as fields, to go with the fields of the short date. `Intl` does
// not take `timeStyle` together with fields.
const timeFields: Record<TimeStyle, Intl.DateTimeFormatOptions> = {
  short: { hour: 'numeric', minute: '2-digit' },
  medium: { hour: 'numeric', minute: '2-digit', second: '2-digit' },
  long: {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  },
  full: {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'long',
  },
};

const hourFormats = new Map<string, '2-digit' | 'numeric'>();

// `timeStyle` writes 9 o'clock as `09` in some locales, like `nb`, and as
// `9` in others, like `en-US` and `fi`. The fields must do the same, so
// `formatDateTime` and `formatTime` give the same time.
function hourFormat(locale: string) {
  let hour = hourFormats.get(locale);
  if (hour == null) {
    // The digits 0-9, like the text it is used for. Other digits, like
    // Chakma ones, can take two UTF-16 code units each.
    const parts = dateTimeFormat(locale, {
      timeStyle: 'short',
      numberingSystem: 'latn',
    }).formatToParts(new Date(2000, 0, 1, 9));
    const digits = parts.find((part) => part.type === 'hour')?.value;
    hour = digits?.length === 2 ? '2-digit' : 'numeric';
    hourFormats.set(locale, hour);
  }
  return hour;
}

// The digits 0-9 in every locale, like the short date and the pickers, so
// a time is the same text in `formatTime` and `formatDateTime`.
const latin: Intl.DateTimeFormatOptions = { numberingSystem: 'latn' };

function timeFieldsFor(locale: string, timeStyle: TimeStyle) {
  return { ...timeFields[timeStyle], hour: hourFormat(locale) };
}

export interface FormatDateTimeOptions {
  /**
   * A date-fns format, like `d.M.yyyy HH:mm`. It wins over `locale`, and
   * names of months and days in it are in English.
   */
  format?: string;
  /**
   * A language tag, like `nb-NO`. Gives the date and time as the locale
   * writes them, like `20.10.2026, 14:30`. Without it, `yyyy-MM-dd HH:mm`.
   * `en_US` works too. A tag that is not valid counts as none.
   */
  locale?: string;
  /** With `locale`: `long` gives `20. oktober 2026 kl. 14:30` in `nb`. */
  dateStyle?: DateStyle;
  /** With `locale`: `medium` adds the seconds. Defaults to `short`. */
  timeStyle?: TimeStyle;
  /**
   * The time zone to show the time in, like `Europe/Oslo` or `UTC`. Without
   * it, the time zone of the machine is used, so a server can give another
   * time than the browser. A string without a time zone, like
   * `2026-10-20T14:30`, is shown as written.
   */
  timeZone?: string;
}

export function formatDateTime(
  date: DateIsh,
  {
    format: pattern,
    locale: localeOption,
    dateStyle,
    timeStyle,
    timeZone: timeZoneOption,
  }: FormatDateTimeOptions = {},
) {
  const value = toDate(date);
  const locale = toLanguageTag(localeOption);
  if (!value) {
    return '';
  }
  const timeZone = timeZoneFor(date, timeZoneOption);
  if (pattern || !locale) {
    return format(
      timeZone ? clockTimeIn(value, timeZone) : value,
      pattern ?? 'yyyy-MM-dd HH:mm',
    );
  }
  return dateTimeFormat(locale, {
    ...(dateStyle
      ? { dateStyle, timeStyle: timeStyle ?? 'short', ...latin }
      : { ...shortDate, ...timeFieldsFor(locale, timeStyle ?? 'short') }),
    ...(timeZone && { timeZone }),
  }).format(value);
}

export interface FormatDateOptions {
  /**
   * A date-fns format, like `d. MMMM yyyy`. It wins over `locale`, and
   * names of months and days in it are in English.
   */
  format?: string;
  /**
   * A language tag, like `nb-NO`. Gives the short date of the locale, like
   * `20.10.2026`, the same as `DatePicker` shows. Without it, `yyyy-MM-dd`.
   * `en_US` works too. A tag that is not valid counts as none.
   */
  locale?: string;
  /** With `locale`: `long` gives `20. oktober 2026` in `nb`. */
  dateStyle?: DateStyle;
  /**
   * The time zone to find the day in, like `Europe/Oslo` or `UTC`. Without
   * it, the time zone of the machine is used, so a server can give another
   * day than the browser. A date without a time zone, like `2026-10-20`, is
   * that day in every time zone.
   */
  timeZone?: string;
}

export function formatDate(
  date: DateIsh,
  {
    format: pattern,
    locale: localeOption,
    dateStyle,
    timeZone: timeZoneOption,
  }: FormatDateOptions = {},
) {
  const value = toDate(date);
  const locale = toLanguageTag(localeOption);
  if (!value) {
    return '';
  }
  const timeZone = timeZoneFor(date, timeZoneOption);
  if (pattern || !locale) {
    return format(
      timeZone ? clockTimeIn(value, timeZone) : value,
      pattern ?? 'yyyy-MM-dd',
    );
  }
  return dateStyle
    ? dateTimeFormat(locale, {
        dateStyle,
        ...latin,
        ...(timeZone && { timeZone }),
      }).format(value)
    : formatShortDate(value, locale, timeZone);
}

export interface FormatTimeOptions {
  /** Shows the seconds. With `locale`, the same as `timeStyle: 'medium'`. */
  seconds?: boolean;
  /**
   * A language tag, like `en-US`. Gives the time as the locale writes it,
   * like `2:30 PM`. Without it, `HH:mm`.
   * `en_US` works too. A tag that is not valid counts as none.
   */
  locale?: string;
  /** With `locale`. Defaults to `short`, or `medium` with `seconds`. */
  timeStyle?: TimeStyle;
  /**
   * The time zone to show the time in, like `Europe/Oslo` or `UTC`. Without
   * it, the time zone of the machine is used, so a server can give another
   * time than the browser. A string without a time zone, like
   * `2026-10-20T14:30`, is shown as written.
   */
  timeZone?: string;
}

export function formatTime(
  date: DateIsh,
  {
    seconds,
    locale: localeOption,
    timeStyle,
    timeZone: timeZoneOption,
  }: FormatTimeOptions = {},
) {
  const value = toDate(date);
  const locale = toLanguageTag(localeOption);
  if (!value) {
    return seconds ? '--:--:--' : '--:--';
  }
  const timeZone = timeZoneFor(date, timeZoneOption);
  if (!locale) {
    return format(
      timeZone ? clockTimeIn(value, timeZone) : value,
      seconds ? 'HH:mm:ss' : 'HH:mm',
    );
  }
  return dateTimeFormat(locale, {
    timeStyle: timeStyle ?? (seconds ? 'medium' : 'short'),
    ...latin,
    ...(timeZone && { timeZone }),
  }).format(value);
}

export interface FormatRelativeTimeOptions {
  /** The time to count from. Defaults to the current time. */
  now?: Date | number;
  /**
   * A language tag, like `nb-NO`. Defaults to `en`. `en_US` works too. A
   * tag that is not valid counts as none.
   */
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
    formatter = new Intl.RelativeTimeFormat(intlLocales(locale), options);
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
    locale: localeOption,
    style = 'long',
  }: FormatRelativeTimeOptions = {},
): string {
  const locale = toLanguageTag(localeOption) ?? 'en';
  const value = toDate(date);
  const from = new Date(now).getTime();
  if (value == null || Number.isNaN(from)) {
    return '';
  }
  // A date without a time, like a due date, counts whole days: the date of
  // today is `today`, not `15 hours ago`.
  const days = isDateOnly(date)
    ? differenceInCalendarDays(value, from)
    : undefined;
  if (days != null && Math.abs(days) < 7) {
    return relativeTimeFormat(locale, { style, numeric: 'auto' }).format(
      days,
      'day',
    );
  }
  const diff = days != null ? days * DAY : value.getTime() - from;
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
