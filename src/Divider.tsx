import styles from './Divider.module.scss';

import { type ComponentProps, type ReactNode } from 'react';

import { cx } from './utils';

export interface DividerProps extends Omit<
  ComponentProps<'div'>,
  'title' | 'color' | 'children'
> {
  horizontal?: boolean;
  title?: ReactNode;
  color?: string;
}

/**
 * A line between content. Other props (`className`, `style`, `ref`,
 * `aria-*`, `data-*`) go on the wrapping `div`.
 */
export function Divider({
  horizontal = false,
  title,
  color,
  className,
  ...props
}: DividerProps) {
  const orientation = horizontal ? 'horizontal' : 'vertical';
  const hasTitle = title != null && typeof title !== 'boolean' && title !== '';
  const colorStyle = { '--divider-color': color } as React.CSSProperties;

  return (
    <div {...props} className={cx(styles.root, className)}>
      {hasTitle ? (
        <div
          role="separator"
          aria-orientation={orientation}
          className={styles.labeled}
          style={colorStyle}
        >
          <span className={styles.title}>{title}</span>
        </div>
      ) : (
        <hr
          className={styles.divider}
          aria-orientation={orientation}
          style={colorStyle}
        />
      )}
    </div>
  );
}
