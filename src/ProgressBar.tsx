import styles from './ProgressBar.module.scss';

import { cx, withAs } from './utils';

export interface ProgressBarProps {
  /** How far it has come, from 0 to 1. */
  value: number;
}

export const ProgressBar = withAs<ProgressBarProps, 'div'>(
  function ProgressBar({
    as: Component = 'div',
    ref,
    value,
    className,
    ...props
  }) {
    // NaN (like 0 / 0) shows an empty bar.
    const percent = Number.isNaN(value)
      ? 0
      : Math.min(100, Math.max(0, value * 100));
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(styles.bar, className)}
        role="progressbar"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={styles.progress} style={{ width: `${percent}%` }} />
      </Component>
    );
  },
);
