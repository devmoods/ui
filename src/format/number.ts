const formatterCache = new Map<string, Intl.NumberFormat>();

export interface FormatNumberOptions extends Intl.NumberFormatOptions {
  /** Defaults to `no`, which gives `1 234,5`. */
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
  { locale = 'no', ...options }: FormatNumberOptions = {},
): string {
  if (typeof Intl === 'undefined' || typeof Intl.NumberFormat === 'undefined') {
    return value.toString();
  }
  const cacheKey = `${locale} ${JSON.stringify(options)}`;
  let formatter = formatterCache.get(cacheKey);
  if (formatter == null) {
    formatter = new Intl.NumberFormat(locale, options);
    formatterCache.set(cacheKey, formatter);
  }
  return formatter.format(value);
}
