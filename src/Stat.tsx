import styles from './Stat.module.scss';

import { type ReactNode } from 'react';
import {
  HiArrowDownRight,
  HiArrowRight,
  HiArrowUpRight,
} from 'react-icons/hi2';

import { isEmptyNode } from './isEmptyNode';
import { useText } from './useText';
import { cx, withAs } from './utils';

export type StatTrend = 'up' | 'down' | 'flat';

export interface StatProps {
  /** What the number is, like "Total value". */
  label: ReactNode;
  /** The number. Format it first, for example with `Money` or `formatNumber`. */
  value: ReactNode;
  /** The change, like "+2.4%". Include the sign. */
  change?: ReactNode;
  /** The direction of the change. Shows an arrow, colored by `upIsGood`. */
  trend?: StatTrend;
  /** Set to false when a lower number is better, like costs or a running pace. */
  upIsGood?: boolean;
  /**
   * What screen readers hear for the arrow, before the change. Defaults to
   * the trend and whether it is good, like "Up, good".
   */
  trendLabel?: ReactNode;
  /** Small text under the value, like "since last week". */
  description?: ReactNode;
  /** A small chart, like a `Sparkline`. */
  chart?: ReactNode;
  size?: 's' | 'm' | 'l';
}

const TREND_ICONS = {
  up: HiArrowUpRight,
  down: HiArrowDownRight,
  flat: HiArrowRight,
};

/**
 * One number with a label, and an optional change and chart. Put a few of
 * them in a `Grid` for a row of key numbers.
 */
export const Stat = withAs<StatProps, 'div'>(function Stat({
  as: Component = 'div',
  className,
  label,
  value,
  change,
  trend,
  upIsGood = true,
  trendLabel,
  description,
  chart,
  size = 'm',
  ...props
}) {
  const t = useText();
  const TrendIcon = trend ? TREND_ICONS[trend] : null;
  const intent =
    trend == null || trend === 'flat'
      ? 'none'
      : (trend === 'up') === upIsGood
        ? 'success'
        : 'danger';
  // The arrow and its color are only a picture, so say the same in words.
  const trendText =
    trendLabel ??
    (trend == null
      ? null
      : intent === 'none'
        ? t(`stat.${trend}`)
        : t(intent === 'success' ? 'stat.good' : 'stat.bad', {
            trend: t(`stat.${trend}`),
          }));

  return (
    <Component
      {...props}
      className={cx(styles.stat, className)}
      data-size={size}
    >
      <div className={styles.label}>{label}</div>
      <div className={styles.value}>{value}</div>
      {(!isEmptyNode(change) || TrendIcon != null) && (
        <div className={styles.change} data-intent={intent}>
          {TrendIcon && <TrendIcon className={styles.icon} aria-hidden />}
          {trendText != null && (
            <span className={styles.hidden}>
              {trendText}
              {!isEmptyNode(change) && ' '}
            </span>
          )}
          {/* One flex item, so text and elements flow as text. */}
          {!isEmptyNode(change) && <span>{change}</span>}
        </div>
      )}
      {!isEmptyNode(description) && (
        <div className={styles.description}>{description}</div>
      )}
      {!isEmptyNode(chart) && <div className={styles.chart}>{chart}</div>}
    </Component>
  );
});
