import styles from './DescriptionList.module.scss';

import { type ReactNode } from 'react';

import { responsiveToggle } from './responsiveCss';
import { type ResponsiveValue } from './useResponsiveValue';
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
    style,
    ...props
  }) {
    return (
      <Component
        {...props}
        className={cx(styles.list, className)}
        // For a responsive value the CSS picks the layout for the screen
        // size, so it is right in the server HTML too.
        style={
          Array.isArray(horizontal)
            ? { ...responsiveToggle('dl-horizontal', horizontal), ...style }
            : style
        }
        data-horizontal={Array.isArray(horizontal) ? undefined : horizontal}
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
