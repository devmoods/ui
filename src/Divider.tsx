import styles from './Divider.module.scss';

import { type ReactNode } from 'react';

export interface DividerProps {
  horizontal?: boolean;
  title?: ReactNode;
  color?: string;
}

export function Divider({ horizontal = false, title, color }: DividerProps) {
  return (
    <div className={styles.root}>
      <hr
        className={styles.divider}
        aria-orientation={horizontal ? 'horizontal' : 'vertical'}
        style={{ '--divider-color': color } as React.CSSProperties}
      />
      {title && <span className={styles.title}>{title}</span>}
    </div>
  );
}
