import styles from './Panel.module.scss';

import { type ReactNode } from 'react';

import { type StackProps } from './Layout';
import { responsiveCss } from './responsiveCss';
import { type Theme } from './theme';
import { useResponsiveValue } from './useResponsiveValue';
import { withAs, cx } from './utils';

export interface PanelProps {
  title?: ReactNode;
  padding?: StackProps['padding'];
  elevation?: keyof Theme['tokens']['shadows'] extends `elevation${infer U}`
    ? U
    : never;
  transparent?: boolean;
}

export const Panel = withAs<PanelProps, 'div'>(function Panel({
  as: Component = 'div',
  className,
  title,
  style,
  padding = 'm',
  elevation = '0',
  children,
  transparent = false,
  ...props
}) {
  const elevationValue = useResponsiveValue(elevation);

  return (
    <Component
      {...props}
      className={cx(styles.panel, className)}
      style={{
        ['--panel-padding' as any]: responsiveCss(
          padding,
          (x) => `var(--spacing-${x})`,
        ),
        ['--panel-elevation' as any]: `var(--shadows-elevation${elevationValue})`,
        ...style,
      }}
      data-title={title}
      data-elevation={elevation}
      data-transparent={transparent}
      data-list-group-bleed
    >
      {title != null && <div className={styles.title}>{title}</div>}
      {children}
    </Component>
  );
});
