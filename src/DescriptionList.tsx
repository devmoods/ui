import styles from './DescriptionList.module.scss';

import { type ReactNode } from 'react';

import { type ResponsiveValue, useResponsiveValue } from './useResponsiveValue';
import { cx, withAs } from './utils';

export interface DescriptionListProps {
  /** Labels on the left and values on the right. Responsive. */
  horizontal?: ResponsiveValue<boolean>;
  /** Lines between the rows. */
  divided?: boolean;
  /** Put the values at the end of the row, like the totals on a receipt. */
  alignValues?: 'start' | 'end';
}

/**
 * Pairs of labels and values, like the details of a product, an order or
 * a vehicle. Fill it with `DescriptionItem`.
 */
export const DescriptionList = withAs<DescriptionListProps, 'dl'>(
  function DescriptionList({
    as: Component = 'dl',
    className,
    horizontal = true,
    divided = false,
    alignValues = 'start',
    ...props
  }) {
    const horizontalValue = useResponsiveValue(horizontal);
    return (
      <Component
        {...props}
        className={cx(styles.list, className)}
        data-horizontal={horizontalValue}
        data-divided={divided}
        data-align={alignValues}
      />
    );
  },
);

export interface DescriptionItemProps {
  label: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function DescriptionItem({
  label,
  children,
  className,
}: DescriptionItemProps) {
  return (
    <div className={cx(styles.item, className)}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>{children}</dd>
    </div>
  );
}
