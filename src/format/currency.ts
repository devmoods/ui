import { formatNumber, type FormatNumberOptions } from './number.js';

export interface FormatCurrencyOptions {
  /**
   * Defaults to `en`, which gives `NOK 1,234.50`. `nb` gives `1 234,50 kr`.
   * `en_US` works too. A tag that is not valid counts as none.
   */
  locale?: string;
  /** Defaults to `NOK` in every locale. */
  currency?: string;
  /** Number of decimals. Defaults to what is normal for the currency. */
  fractionDigits?: number;
  /**
   * `exceptZero` shows a `+` on positive amounts, for changes. By default an
   * amount that rounds to zero, like `-0.001`, has no minus.
   */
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
  const options: FormatNumberOptions = {
    locale,
    style: 'currency',
    currency,
    signDisplay,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  };
  // Intl writes `-NOK 0.00` for an amount below zero that rounds to zero.
  // signDisplay `negative` leaves the minus out, but throws before Firefox
  // 116, so do the same here.
  if (
    (signDisplay == null || signDisplay === 'auto') &&
    (value < 0 || Object.is(value, -0))
  ) {
    const zero = formatNumber(0, options);
    if (formatNumber(-value, options) === zero) {
      return zero;
    }
  }
  return formatNumber(value, options);
}
