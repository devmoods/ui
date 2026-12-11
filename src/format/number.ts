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
 * `{ notation: 'compact' }`. By default a number that rounds to zero, like
 * `-0.0001`, has no minus.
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
  // Intl writes `-0` for a number below zero that rounds to zero.
  // signDisplay `negative` leaves the minus out, but throws before Firefox
  // 116, so do the same here. The signed number is formatted, so a rounding
  // mode like `floor` still rounds it away from zero. Only the digits are
  // checked, as the sign can come with a direction mark (`ar`, `he`) or be
  // parentheses (`currencySign: 'accounting'`).
  if (
    (options.signDisplay == null || options.signDisplay === 'auto') &&
    (value < 0 || Object.is(value, -0)) &&
    roundsToZero(formatter, value)
  ) {
    return formatter.format(0);
  }
  return formatter.format(value);
}

function roundsToZero(formatter: Intl.NumberFormat, value: number) {
  // The locale's own zero, like `0`, `٠` or `۰`. One digit, as options
  // like `minimumIntegerDigits` give more.
  const [zero] = formatter
    .formatToParts(0)
    .find((part) => part.type === 'integer')!.value;
  const digits = formatter
    .formatToParts(value)
    .filter((part) => part.type === 'integer' || part.type === 'fraction');
  // `-Infinity` has no digits, and is not zero.
  return (
    digits.length > 0 &&
    digits.every((part) => part.value.split(zero).join('') === '')
  );
}
