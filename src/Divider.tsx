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
  return (
    <div {...props} className={cx(styles.root, className)}>
      <hr
        className={styles.divider}
        aria-orientation={horizontal ? 'horizontal' : 'vertical'}
        style={{ '--divider-color': color } as React.CSSProperties}
      />
      {title && <span className={styles.title}>{title}</span>}
    </div>
  );
}
