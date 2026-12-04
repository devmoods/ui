import { formatNumber } from './format/number';

/**
 * A number as the locale writes it, like `12 345` or `2,5` in `nb`. Without
 * a locale it is English, like `12,345` and `2.5`, the same as
 * `formatNumber`.
 */
export function numberText(value: number, locale: string | undefined) {
  // All the digits, not only the 3 Intl keeps by default. 20 is the most
  // Safari 16 takes.
  return formatNumber(value, { locale, maximumFractionDigits: 20 });
}
