import { formatNumber } from './number.js';

export interface FormatCurrencyOptions {
  /**
   * Defaults to `en`, which gives `NOK 1,234.50`. `nb` gives `1 234,50 kr`.
   * `en_US` works too. A tag that is not valid counts as none.
   */
  locale?: string;
  /**
   * Defaults to `NOK` in every locale. A code that is not three letters,
   * like `kr` or an empty string, gives the plain number with two
   * decimals, like `1,234.50`, and a warning in development.
   */
  currency?: string;
  /** Number of decimals. Defaults to what is normal for the currency. */
  fractionDigits?: number;
  /**
   * `exceptZero` shows a `+` on positive amounts, for changes. By default an
   * amount that rounds to zero, like `-0.001`, has no minus.
   */
  signDisplay?: Intl.NumberFormatOptions['signDisplay'];
}

const warned = new Set<string>();

// `Intl` takes any three letters as a currency code, like `NOK` or `usd`,
// and throws for anything else.
const currencyCode = /^[a-z]{3}$/i;

export function formatCurrency(
  value: number,
  {
    locale,
    currency = 'NOK',
    fractionDigits,
    signDisplay,
  }: FormatCurrencyOptions = {},
): string {
  if (!currencyCode.test(currency)) {
    // Once per code, not once per amount.
    if (
      typeof process !== 'undefined' &&
      process.env.NODE_ENV !== 'production' &&
      !warned.has(currency)
    ) {
      warned.add(currency);
      // oxlint-disable-next-line no-console
      console.warn(
        `@devmoods/ui: "${currency}" is not a currency code. Use one like "NOK".`,
      );
    }
    // A plain number, so one bad code does not break the page, and no
    // wrong currency is shown.
    const digits = fractionDigits ?? 2;
    return formatNumber(value, {
      locale,
      signDisplay,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }
  return formatNumber(value, {
    locale,
    style: 'currency',
    currency,
    signDisplay,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}
