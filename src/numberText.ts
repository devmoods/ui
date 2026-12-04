import { formatNumber } from './format/number';

/**
 * A number as the locale writes it, like `12 345` or `2,5` in `nb`. Without
 * a locale it is written as JavaScript does, like `12345` and `2.5`.
 */
export function numberText(value: number, locale: string | undefined) {
  // All the digits, like without a locale. Intl keeps 3 by default. 20 is
  // the most Safari 16 takes.
  return locale
    ? formatNumber(value, { locale, maximumFractionDigits: 20 })
    : String(value);
}
