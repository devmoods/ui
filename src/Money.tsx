import styles from './Money.module.scss';

import { formatCurrency, type FormatCurrencyOptions } from './format/currency';
import { useLocaleProp } from './useLocaleProp';
import { cx, withAs } from './utils';

export interface MoneyProps extends FormatCurrencyOptions {
  value: number;
  /** The value is in øre or cents, so it is divided by 100. */
  minorUnits?: boolean;
}

/**
 * An amount of money, like `1 234,50 kr` in `nb`. It follows the locale from
 * `LocaleProvider`, or else English (`NOK 1,234.50`). The currency is `NOK`
 * unless you set `currency`. Digits have the same width, so
 * amounts line up in lists and tables, and the amount never breaks over two
 * lines. Negative amounts get `data-negative`, with no color, so apps can
 * style them with `[data-negative]`. An amount that rounds to zero, like
 * `-0.001`, is `NOK 0.00`, with no minus and no `data-negative`. A
 * `currency` that is not a three-letter code shows the plain number.
 */
export const Money = withAs<MoneyProps, 'span'>(function Money({
  as: Component = 'span',
  className,
  value,
  minorUnits = false,
  locale: localeProp,
  currency,
  fractionDigits,
  signDisplay,
  ...props
}) {
  const locale = useLocaleProp(localeProp);
  const amount = minorUnits ? value / 100 : value;
  const options = { locale, currency, fractionDigits, signDisplay };
  // Negative after rounding, so `-0.001` is zero and not negative.
  const negative =
    amount < 0 &&
    formatCurrency(-amount, options) !== formatCurrency(0, options);
  return (
    <Component
      {...props}
      className={cx(styles.money, className)}
      data-negative={negative || undefined}
    >
      {formatCurrency(amount, options)}
    </Component>
  );
});
