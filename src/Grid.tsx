import styles from './Grid.module.scss';

import { type ResponsiveSpacingValue } from './Layout';
import { useResponsiveValues } from './useResponsiveValue';
import { cx, toCssLength, withAs } from './utils';

export interface GridProps {
  /** Items are at least this wide. The grid fits as many columns as there is room for. */
  minItemWidth?: number | string;
  spacing?: ResponsiveSpacingValue;
}

/**
 * A grid of equal columns that wraps by itself. Good for cards.
 */
export const Grid = withAs<GridProps, 'div'>(function Grid({
  as: Component = 'div',
  className,
  style,
  minItemWidth = 240,
  spacing = 'm',
  ...props
}) {
  const [spacingValue] = useResponsiveValues([spacing]);

  return (
    <Component
      {...props}
      className={cx(styles.grid, className)}
      style={{
        ['--grid-min-item-width' as string]: toCssLength(minItemWidth),
        ['--grid-spacing' as string]: `var(--spacing-${spacingValue})`,
        ...style,
      }}
    />
  );
});
