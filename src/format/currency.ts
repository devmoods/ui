import { formatNumber } from './number.js';

export interface FormatCurrencyOptions {
  /** Defaults to `en`, which gives `NOK 1,234.50`. `nb` gives `1 234,50 kr`. */
  locale?: string;
  /** Defaults to `NOK` in every locale. */
  currency?: string;
  /** Number of decimals. Defaults to what is normal for the currency. */
  fractionDigits?: number;
  /** `exceptZero` shows a `+` on positive amounts, for changes. */
  signDisplay?: Intl.NumberFormatOptions['signDisplay'];
}

export function formatCurrency(
  value: number,
  {
    locale,
    currency = 'NOK',
    fractionDigits,
    signDisplay,
  }: FormatCurrencyOptions = {},
): string {
  return formatNumber(value, {
    locale,
    style: 'currency',
    currency,
    signDisplay,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}
