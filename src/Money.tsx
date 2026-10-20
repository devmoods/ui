import styles from './Money.module.scss';

import { formatCurrency, type FormatCurrencyOptions } from './format/currency';
import { useLocale } from './LocaleProvider';
import { cx, withAs } from './utils';

export interface MoneyProps extends FormatCurrencyOptions {
  value: number;
  /** The value is in øre or cents, so it is divided by 100. */
  minorUnits?: boolean;
}

/**
 * An amount of money, like `kr 1 234,50`. Digits have the same width, so
 * amounts line up in lists and tables, and the amount never breaks over two
 * lines. Negative amounts get `data-negative`, with no color, so apps can
 * style them with `[data-negative]`.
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
  const contextLocale = useLocale();
  const locale = localeProp ?? contextLocale;
  const amount = minorUnits ? value / 100 : value;
  return (
    <Component
      {...props}
      className={cx(styles.money, className)}
      data-negative={amount < 0 || undefined}
    >
      {formatCurrency(amount, {
        locale,
        currency,
        fractionDigits,
        signDisplay,
      })}
    </Component>
  );
});
