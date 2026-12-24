import styles from './CircularProgress.module.scss';

import { type CSSProperties, type HTMLProps, type ReactNode, use } from 'react';

import { InsideLoaderContext } from './loaderContext';
import { useText } from './useText';
import { cx } from './utils';

export interface CircularProgressProps extends HTMLProps<HTMLDivElement> {
  size?: number;
  thickness?: number;
  value?: number;
  color?: string;
  children?: ReactNode;
}

// From Material-UI
export function CircularProgress({
  size = 52,
  thickness = 2,
  value,
  color = 'var(--CircularProgress-color, var(--colors-secondary))',
  children,
  className,
  style,
  ...props
}: CircularProgressProps) {
  const t = useText();
  const insideLoader = use(InsideLoaderContext);
  const circleStyle: CSSProperties = {};
  const rootProps: HTMLProps<HTMLDivElement> = {};

  if (
    value == null &&
    props['aria-label'] == null &&
    props['aria-labelledby'] == null
  ) {
    if (insideLoader) {
      // The Loader around it already says "Loading". Read once, not twice.
      rootProps['aria-hidden'] = true;
    } else {
      // A spinner needs a name. Give your own when you know what loads.
      rootProps['aria-label'] = t('loading');
    }
  }

  if (typeof value === 'number') {
    // Keep it from 0 to 100, like aria-valuemin and aria-valuemax say.
    // NaN (like 0 / 0) shows an empty ring.
    const percent = Number.isNaN(value) ? 0 : Math.min(100, Math.max(0, value));
    const circumference = 2 * Math.PI * ((size - thickness) / 2);
    circleStyle.strokeDasharray = circumference.toFixed(3);
    rootProps['aria-valuenow'] = Math.round(percent);
    rootProps['aria-valuemin'] = 0;
    rootProps['aria-valuemax'] = 100;

    circleStyle.strokeDashoffset = `${(
      ((100 - percent) / 100) *
      circumference
    ).toFixed(3)}px`;
  }

  return (
    <div
      className={cx(styles.root, className)}
      role="progressbar"
      {...rootProps}
      {...props}
      style={{
        color,
        width: size,
        height: size,
        ...style,
      }}
    >
      <svg
        aria-hidden="true"
        className={cx({
          [styles.indeterminate]: value == null,
          [styles.static]: typeof value === 'number',
        })}
        viewBox={`${size / 2} ${size / 2} ${size} ${size}`}
      >
        <circle
          className={styles.circleTrack}
          cx={size}
          cy={size}
          r={(size - thickness) / 2}
          fill="none"
          strokeWidth={thickness}
        />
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
          strokeLinecap="round"
          pathLength={value == null ? 100 : undefined}
        />
      </svg>

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--colors-primary-text)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
