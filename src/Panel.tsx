import { type ReactNode } from 'react';

import { type StackProps } from './Layout';
import styles from './Panel.module.scss';
import { type Theme } from './theme';
import { useResponsiveValue } from './useResponsiveValue';
import { forwardRefWithAs, cx } from './utils';

export interface PanelProps {
  title?: ReactNode;
  padding?: StackProps['padding'];
  elevation?: keyof Theme['tokens']['shadows'] extends `elevation${infer U}`
    ? U
    : never;
}

export const Panel = forwardRefWithAs<PanelProps, 'div'>(function Panel(
  {
    as: Component = 'div',
    className,
    title,
    style,
    padding = 'm',
    elevation = '0',
    children,
    ...props
  },
  ref,
) {
  const paddingValue = useResponsiveValue(padding);
  const elevationValue = useResponsiveValue(elevation);

  return (
    <Component
      ref={ref}
      {...props}
      className={cx(styles.panel, className)}
      style={{
        ['--panel-padding' as any]: `var(--spacing-${paddingValue})`,
        ['--panel-elevation' as any]: `var(--shadows-elevation${elevationValue})`,
        ...style,
      }}
      data-title={title}
    >
      <div className={styles.title}>{title}</div>
      {children}
    </Component>
  );
});
