import { formatNumber } from './format/number';

/**
 * A number as the locale writes it, like `12 345` or `2,5` in `nb`. Without
 * a locale it is written as JavaScript does, like `12345` and `2.5`.
 */
export function numberText(value: number, locale: string | undefined) {
  return locale ? formatNumber(value, { locale }) : String(value);
}
