import styles from './Divider.module.scss';

import { type ReactNode } from 'react';


export interface DividerProps {
  horizontal?: boolean;
  title?: ReactNode;
}

export function Divider({ horizontal = false, title }: DividerProps) {
  return (
    <div className={styles.root}>
      <hr
        className={styles.divider}
        aria-orientation={horizontal ? 'horizontal' : 'vertical'}
      />
      {title && <span className={styles.title}>{title}</span>}
    </div>
  );
}
