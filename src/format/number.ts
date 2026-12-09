import { intlLocales, toLanguageTag } from './languageTag.js';

const formatterCache = new Map<string, Intl.NumberFormat>();

export interface FormatNumberOptions extends Intl.NumberFormatOptions {
  /**
   * Defaults to `en`, which gives `1,234.5`. Pass `useLocale()` to follow
   * `LocaleProvider`, for example `nb` gives `1 234,5`. `en_US` works too.
   * A tag that is not valid counts as none.
   */
  locale?: string;
}

/**
 * Formats a number with `Intl.NumberFormat`, and keeps the formatter for the
 * next call. Takes all `Intl.NumberFormat` options, for example
 * `{ maximumFractionDigits: 1 }`, `{ style: 'percent' }` or
 * `{ notation: 'compact' }`.
 */
export function formatNumber(
  value: number,
  { locale: localeOption, ...options }: FormatNumberOptions = {},
): string {
  const locale = toLanguageTag(localeOption) ?? 'en';
  if (typeof Intl === 'undefined' || typeof Intl.NumberFormat === 'undefined') {
    return value.toString();
  }
  const cacheKey = `${locale} ${JSON.stringify(options)}`;
  let formatter = formatterCache.get(cacheKey);
  if (formatter == null) {
    formatter = new Intl.NumberFormat(intlLocales(locale), options);
    formatterCache.set(cacheKey, formatter);
  }
  return formatter.format(value);
}
