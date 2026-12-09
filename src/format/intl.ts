import { format } from 'date-fns';

import { intlLocales } from './languageTag.js';

const formatterCache = new Map<string, Intl.DateTimeFormat>();

/**
 * A cached `Intl.DateTimeFormat`. It is shared with the components, so a
 * date in a table and in a `DatePicker` is the same text.
 */
export function dateTimeFormat(
  locale: string,
  options: Intl.DateTimeFormatOptions,
) {
  const cacheKey = `${locale} ${JSON.stringify(options)}`;
  let formatter = formatterCache.get(cacheKey);
  if (formatter == null) {
    // The calendar grid is Gregorian. Some locales, like `fa-IR` and
    // `th-TH`, use another calendar by default.
    formatter = new Intl.DateTimeFormat(intlLocales(locale), {
      calendar: 'gregory',
      ...options,
    });
    formatterCache.set(cacheKey, formatter);
  }
  return formatter;
}

export const shortDate: Intl.DateTimeFormatOptions = {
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
