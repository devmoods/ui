import { format } from 'date-fns';

import { cacheGetOrSet } from './cache.js';
import { intlLocales } from './languageTag.js';

const formatterCache = new Map<string, Intl.DateTimeFormat>();

let machineZone: string | null = null;

/**
 * The time zone of the machine, for a cache key. A formatter without a
 * `timeZone` keeps the zone it was made in, also when the user travels with
 * the app open. By name, as two zones can have the same offset today and not
 * on the date that is written.
 *
 * A lookup takes up to 0.1 ms, so all dates in one render share it.
 */
export function machineZoneKey() {
  // A server does not travel.
  if (typeof window === 'undefined') {
    return '';
  }
  if (machineZone === null) {
    machineZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    queueMicrotask(() => {
      machineZone = null;
    });
  }
  return machineZone;
}

/**
 * A cached `Intl.DateTimeFormat`. It is shared with the components, so a
 * date in a table and in a `DatePicker` is the same text.
 */
export function dateTimeFormat(
  locale: string,
  options: Intl.DateTimeFormatOptions,
) {
  const zone = options.timeZone ? '' : machineZoneKey();
  const cacheKey = `${locale} ${JSON.stringify(options)} ${zone}`;
  // The calendar grid is Gregorian. Some locales, like `fa-IR` and
  // `th-TH`, use another calendar by default.
  return cacheGetOrSet(
    formatterCache,
    cacheKey,
    () =>
      new Intl.DateTimeFormat(intlLocales(locale), {
        calendar: 'gregory',
        ...options,
      }),
  );
}

export const shortDate: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  numberingSystem: 'latn',
};

/**
 * A date as the locale writes it, like `20.10.2026` for `nb` or `10/20/2026`
 * for `en-US`. Without a locale it is `2026-10-20`. `timeZone` is used
 * with a locale.
 */
export function formatShortDate(
  date: Date,
  locale: string | undefined,
  timeZone?: string,
) {
  if (!locale) {
    return format(date, 'yyyy-MM-dd');
  }
  // Only numbers and separators, so the text can be read back. Words, like
  // `г.` for year in `bg`, are left out. Direction marks, which `ar` puts
  // around the separators, mix up the order of the numbers in a text field.
  return dateTimeFormat(locale, { ...shortDate, ...(timeZone && { timeZone }) })
    .formatToParts(date)
    .map((part) =>
      part.type === 'literal' && /\p{L}/u.test(part.value) ? ' ' : part.value,
    )
    .join('')
    .replace(/[\u200e\u200f\u061c]/g, '')
    .trim();
}

// A time zone at the end of an ISO time, like `Z`, `+01:00` or `-0800`.
export const zoneSuffix = /(Z|[+-]\d{2}(:?\d{2})?)$/i;

/**
 * Whether the date is a moment in time, the same moment all over the world:
 * a `Date`, a number, or a string with a time zone. A string without one,
 * like `2026-10-20` or `2026-10-20T14:30`, is a clock time. It is the same
 * in every time zone, so a `timeZone` option does not move it.
 */
export function isInstant(date: Date | string | number) {
  if (typeof date !== 'string') {
    return true;
  }
  const text = date.trim();
  return /[T ]/i.test(text) && zoneSuffix.test(text);
}

/** Whether the date is a string with a date and no time, like `2026-10-20`. */
export function isDateOnly(date: unknown): boolean {
  return typeof date === 'string' && !/[T ]/i.test(date.trim());
}

const warnedZones = new Set<string>();

/**
 * The time zone if `Intl` knows it, like `Europe/Oslo` or `UTC`. One it does
 * not know gives `undefined`, so the time zone of the machine is used, and
 * one bad value does not break the app.
 */
export function toTimeZone(timeZone: string | undefined) {
  if (!timeZone) {
    return undefined;
  }
  try {
    dateTimeFormat('en', { timeZone });
    return timeZone;
  } catch {
    if (process.env.NODE_ENV !== 'production' && !warnedZones.has(timeZone)) {
      warnedZones.add(timeZone);
      // oxlint-disable-next-line no-console
      console.warn(
        `@devmoods/ui: "${timeZone}" is not a time zone. Use one like "Europe/Oslo".`,
      );
    }
    return undefined;
  }
}

const clockFields: Intl.DateTimeFormatOptions = {
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
};

/**
 * A `Date` with the clock time in `timeZone` as its local time. date-fns
 * only knows the time zone of the machine, so this lets its `format` write
 * the time in another one. Two limits: zone tokens like `xxx` still give
 * the machine's offset, and a clock time the machine skips for summer time
 * does not exist as a local time, so it moves by an hour. The `Intl` path
 * (with a `locale`) has neither.
 */
export function clockTimeIn(date: Date, timeZone: string) {
  const parts = dateTimeFormat('en', {
    ...clockFields,
    timeZone,
  }).formatToParts(date);
  const field = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const clock = new Date(date.getTime());
  clock.setFullYear(field('year'), field('month') - 1, field('day'));
  clock.setHours(
    field('hour'),
    field('minute'),
    field('second'),
    date.getMilliseconds(),
  );
  return clock;
}
