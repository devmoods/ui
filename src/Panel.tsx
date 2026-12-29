import styles from './Panel.module.scss';

import { type ReactNode } from 'react';

import { type StackProps } from './Layout';
import { responsiveCss } from './responsiveCss';
import { type Theme } from './theme';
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
  return (
    <Component
      {...props}
      className={cx(styles.panel, className)}
      style={{
        ['--panel-padding' as string]: responsiveCss(
          padding,
          (x) => `var(--spacing-${x})`,
        ),
        ['--panel-elevation' as string]: `var(--shadows-elevation${elevation})`,
        ...style,
      }}
      data-elevation={elevation}
      data-transparent={transparent}
      data-list-group-bleed
    >
      {title != null && typeof title !== 'boolean' && title !== '' && (
        <div className={styles.title}>{title}</div>
      )}
      {children}
    </Component>
  );
});
