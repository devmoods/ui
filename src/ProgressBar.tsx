import * as React from 'react';

import styles from './ProgressBar.module.scss';

export interface ProgressBarProps {
  value: number;
}

export function ProgressBar({ value }: ProgressBarProps) {
  return (
    <div className={styles.bar}>
      <div className={styles.progress} style={{ width: `${value * 100}%` }} />
    </div>
  );
}
