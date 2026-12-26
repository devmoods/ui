import styles from './Sparkline.module.scss';

import {
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  use,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { canUseDOM } from './dom';
import { listenForHoverEscape } from './hoverEscape';
import { isComposingKey } from './isComposingKey';
import { useLocale } from './LocaleProvider';
import { numberText } from './numberText';
import { ThemeScopeContext } from './themeScopeContext';
import { usePortalRootOf } from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';
import { ViewActiveContext } from './viewActiveContext';

export interface SparklineProps extends Omit<
  ComponentProps<'div'>,
  'children' | 'aria-label' | 'role' | 'tabIndex'
> {
  /**
   * The values, oldest first. A value that is not a finite number, like
   * `NaN`, is left out of the chart.
   */
  data: number[];
  /** A label for each value, like a date. Shown with the value on hover. */
  labels?: ReactNode[];
  /** Defaults to the number as the locale writes it, like `1 234,5`. */
  formatValue?: (value: number) => ReactNode;
  /** A line for change over time, bars for amounts per day or week. */
  variant?: 'line' | 'bar';
  /** Height in pixels. The width fills the parent. */
  height?: number;
  /**
   * The bottom of the scale. Defaults to the lowest value, or 0 for bars
   * when no value is lower, but not above `max`. A lower value is drawn at
   * the bottom edge.
   */
  min?: number;
  /**
   * The top of the scale. Defaults to the highest value, or 0 for bars
   * when no value is higher, but not below `min`. A higher value is drawn
   * at the top edge.
   */
  max?: number;
  /** Says what the chart shows, like "Price the last 30 days". */
  'aria-label': string;
}

/**
 * A small chart without axes, for a trend next to a number. Hover, touch or
 * use the arrow keys to see each value. Other props (`ref`, `id`, `aria-*`,
 * `data-*`) go on the chart.
 */
export function Sparkline({
  data,
  labels,
  formatValue: formatValueProp,
  variant = 'line',
  height = 40,
  min: minProp,
  max: maxProp,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  className,
  style,
  ref: userRef,
  onPointerMove,
  onPointerDown,
  onPointerLeave,
  onKeyDown: onKeyDownProp,
  onBlur,
  ...props
}: SparklineProps) {
  const t = useText();
  const locale = useLocale();
  const formatValue =
    formatValueProp ?? ((value: number) => numberText(value, locale));
  const [active, setActive] = useState<number | null>(null);
  const descriptionId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [rootElement, setRootElement] = useState<HTMLDivElement | null>(null);
  const forkedRef = useForkedRef(userRef, ref, setRootElement);
  const portalRoot = usePortalRootOf(rootElement);
  const themeScope = use(ThemeScopeContext);

  // The tooltip is fixed to the window, so a parent with `overflow: hidden`,
  // like a Card, does not cut it off. It is placed from the chart's position.
  const [rect, setRect] = useState<DOMRect | null>(null);
  const viewActive = use(ViewActiveContext) !== false;
  if ((!viewActive || data.length === 0) && active != null) {
    setActive(null);
  }
  const isActive = active != null;
  useSafeLayoutEffect(() => {
    setRect(isActive ? ref.current!.getBoundingClientRect() : null);
  }, [isActive]);

  // The tooltip would be left behind when the page scrolls, so hide it.
  useEffect(() => {
    if (!isActive || !rootElement) {
      return;
    }
    const hide = () => setActive(null);
    const stopListening = listenForHoverEscape(rootElement, hide);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      stopListening();
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [isActive, rootElement]);

  // One NaN would make the whole scale NaN, so only finite values count.
  const values = data.filter(Number.isFinite);
  // A scale made from the values does not go past a given `min` or `max`,
  // or values beyond that bound would be drawn at the other edge.
  const min =
    minProp ??
    Math.min(
      variant === 'bar' || values.length === 0
        ? Math.min(0, ...values)
        : Math.min(...values),
      maxProp ?? Infinity,
    );
  // Bars grow from zero, so zero is in the scale. Only losses go down from
  // the top.
  const max =
    maxProp ??
    Math.max(
      values.length === 0
        ? min
        : variant === 'bar'
          ? Math.max(0, ...values)
          : Math.max(...values),
      min,
    );
  const range = max - min;

  // Positions in percent of the chart, from the left and from the top.
  const x = (index: number) =>
    variant === 'bar'
      ? ((index + 0.5) / data.length) * 100
      : data.length === 1
        ? 50
        : (index / (data.length - 1)) * 100;

  // A value outside `min` and `max` is drawn at the edge, inside the
  // chart. The text keeps the true value.
  // With no range, like all values the same, a value above it is at the
  // top and the rest at the bottom.
  const y = (value: number) =>
    range === 0
      ? value > max
        ? 0
        : 100
      : Math.min(100, Math.max(0, (1 - (value - min) / range) * 100));
  // Bars go up from zero, and down for a negative value. With a scale that
  // does not hold zero, they start at its edge.
  const zero = y(0);
  const barBox = (value: number) => {
    // At least 2%, so a small value is not mistaken for a missing one.
    const size = Math.max(2, Math.abs(y(value) - zero));
    const top = value < 0 ? zero : zero - size;
    return {
      top: `${Math.min(100 - size, Math.max(0, top))}%`,
      height: `${size}%`,
    };
  };

  const last = data.length - 1;
  // The data can get shorter while a point is active.
  const shown = active == null ? last : Math.min(active, last);

  const indexAt = (e: PointerEvent<HTMLDivElement>) => {
    const bounds = e.currentTarget.getBoundingClientRect();
    const ratio =
      bounds.width > 0 ? (e.clientX - bounds.left) / bounds.width : 1;
    const index =
      variant === 'bar'
        ? Math.floor(ratio * data.length)
        : Math.round(ratio * last);
    return Math.max(0, Math.min(last, index));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDownProp?.(e);
    if (e.defaultPrevented) {
      return;
    }
    const keys: Record<string, number> = {
      ArrowLeft: Math.max(0, shown - 1),
      ArrowRight: Math.min(last, shown + 1),
      Home: 0,
      End: last,
    };
    if (e.key in keys) {
      e.preventDefault();
      setActive(keys[e.key]);
    } else if (
      e.key === 'Escape' &&
      isActive &&
      !isComposingKey(e.nativeEvent)
    ) {
      e.preventDefault();
      setActive(null);
    }
  };

  if (data.length === 0) {
    return (
      <div
        {...props}
        ref={forkedRef}
        className={cx(styles.sparkline, className)}
        style={{ height, ...style }}
        role="img"
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        onPointerMove={onPointerMove}
        onPointerDown={onPointerDown}
        onPointerLeave={onPointerLeave}
        onKeyDown={onKeyDownProp}
        onBlur={onBlur}
      />
    );
  }

  const shownIndices = data.flatMap((value, index) =>
    Number.isFinite(value) ? [index] : [],
  );
  const points = shownIndices.map((index) => `${x(index)},${y(data[index])}`);
  const hasValue = Number.isFinite(data[shown]);
  const shownValue = hasValue
    ? formatValue(data[shown])
    : t('sparkline.noValue');
  const pointText = (
    <>
      {labels?.[shown] != null && <>{labels[shown]}: </>}
      {shownValue}
    </>
  );

  return (
    <>
      <div
        {...props}
        ref={forkedRef}
        className={cx(styles.sparkline, className)}
        style={{ height, ...style }}
        role="img"
        aria-label={ariaLabel}
        aria-describedby={cx(ariaDescribedBy, descriptionId)}
        // Focusable, so keyboard users can step through the values with
        // the arrow keys.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        data-variant={variant}
        data-active={active != null || undefined}
        onPointerMove={(e) => {
          onPointerMove?.(e);
          if (!e.defaultPrevented) {
            setActive(indexAt(e));
          }
        }}
        onPointerDown={(e) => {
          onPointerDown?.(e);
          if (!e.defaultPrevented) {
            setActive(indexAt(e));
          }
        }}
        onPointerLeave={(e) => {
          onPointerLeave?.(e);
          setActive(null);
        }}
        onKeyDown={onKeyDown}
        onBlur={(e) => {
          onBlur?.(e);
          setActive(null);
        }}
      >
        {variant === 'line' ? (
          <svg
            className={styles.svg}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* The area starts and ends below the first and last points,
                so a missing value at an end does not fill a slope. */}
            {shownIndices.length > 0 && (
              <polygon
                className={styles.area}
                points={`${x(shownIndices[0])},100 ${points.join(' ')} ${x(shownIndices.at(-1)!)},100`}
              />
            )}
            <polyline
              className={styles.line}
              points={points.join(' ')}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : (
          <div
            className={styles.bars}
            // Leave at least half of each pointer interval for the bar.
            style={{ columnGap: `min(2px, ${50 / data.length}%)` }}
            aria-hidden="true"
          >
            {data.map((value, index) => (
              <div
                // Values can repeat. A bar is its place in the data.
                // oxlint-disable-next-line react/no-array-index-key
                key={index}
                className={styles.bar}
                data-current={index === shown || undefined}
                data-negative={value < 0 || undefined}
                style={Number.isFinite(value) ? barBox(value) : { height: 0 }}
              />
            ))}
          </div>
        )}

        {variant === 'line' && (
          <>
            {active != null && (
              <div
                className={styles.crosshair}
                style={{ left: `${x(shown)}%` }}
                aria-hidden="true"
              />
            )}
            {hasValue && (
              <div
                className={styles.dot}
                style={{ left: `${x(shown)}%`, top: `${y(data[shown])}%` }}
                aria-hidden="true"
              />
            )}
          </>
        )}

        {active != null &&
          rect != null &&
          canUseDOM &&
          viewActive &&
          createPortal(
            <div
              className={cx(styles.tooltip, themeScope?.className)}
              style={{
                ...themeScope?.style,
                left: rect.left + (x(shown) / 100) * rect.width,
                top: rect.top,
              }}
              lang={portalRoot.lang}
              data-edge={
                x(shown) < 20 ? 'start' : x(shown) > 80 ? 'end' : undefined
              }
              aria-hidden="true"
            >
              <strong>{shownValue}</strong>
              {labels?.[shown] != null && <span>{labels[shown]}</span>}
            </div>,
            portalRoot.root ?? document.body,
          )}
      </div>
      {/* What screen readers hear for the current point. It sits outside the
          image, as the content of an image is not read. */}
      <span id={descriptionId} className={styles.hidden}>
        {pointText}
      </span>
      {/* Read out only while the user moves between the points. New data,
          like on a dashboard that polls, is not read. */}
      <span className={styles.hidden} aria-live="polite">
        {active != null && pointText}
      </span>
    </>
  );
}
