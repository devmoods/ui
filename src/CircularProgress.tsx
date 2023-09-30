import type * as React from 'react';

import styles from './CircularProgress.module.scss';
import { cx } from './utils';

export interface CircularProgressProps extends React.HTMLProps<HTMLDivElement> {
  size?: number;
  thickness?: number;
  value?: number;
  color?: string;
}

// From Material-UI
export function CircularProgress({
  size = 52,
  thickness = 2,
  value,
  color = 'var(--CircularProgress-color)',
  ...props
}: CircularProgressProps) {
  const circleStyle: React.CSSProperties = {};
  const rootStyle: React.CSSProperties = {};
  const rootProps: React.HTMLProps<HTMLDivElement> = {};

  if (typeof value === 'number') {
    const circumference = 2 * Math.PI * ((size - thickness) / 2);
    circleStyle.strokeDasharray = circumference.toFixed(3);
    rootProps['aria-valuenow'] = Math.round(value);

    circleStyle.strokeDashoffset = `${(
      ((100 - value) / 100) *
      circumference
    ).toFixed(3)}px`;
    rootStyle.transform = 'rotate(-90deg)';
  }

  return (
    <div
      className={cx(styles.root, {
        [styles.indeterminate]: value == null,
        [styles.static]: typeof value === 'number',
      })}
      style={{
        color,
        width: size,
        height: size,
        ...rootStyle,
      }}
      role="progressbar"
      {...rootProps}
      {...props}
    >
      <svg viewBox={`${size / 2} ${size / 2} ${size} ${size}`}>
        <circle
          className={cx(styles.circle, {
            [styles.circleIndeterminate]: value == null,
            [styles.circleStatic]: typeof value === 'number',
          })}
          style={circleStyle}
          cx={size}
          cy={size}
          r={(size - thickness) / 2}
          fill="none"
          strokeWidth={thickness}
        />
      </svg>
    </div>
  );
}
