import { useEffect, useState } from 'react';

export interface UseInViewOptions {
  /** The element to measure against. Default: the viewport. */
  root?: Element | Document | null;
  /** Grows or shrinks the root, like CSS margin: `'200px 0px'`. */
  rootMargin?: string;
  /**
   * How much of the element must show to count as in view, from 0 to 1.
   * With an array, `inView` is true from the smallest step, and `entry`
   * updates at each step. Default: 0.
   */
  threshold?: number | number[];
  /** `false` stops watching and keeps the last value. Default: `true`. */
  enabled?: boolean;
  /**
   * Stop watching the first time the element is in view, and stay `true`,
   * also for a new element.
   */
  once?: boolean;
  /**
   * The value before the first measure: on the server, during hydration,
   * for a new element, and where `IntersectionObserver` is missing.
   * Default: `false`.
   */
  initialInView?: boolean;
}

export interface UseInViewResult<T extends Element> {
  /** Give it to the element to watch. */
  ref: (element: T | null) => void;
  inView: boolean;
  /** The last entry from `IntersectionObserver`, or `null` before one. */
  entry: IntersectionObserverEntry | null;
}

interface Measure {
  inView: boolean;
  entry: IntersectionObserverEntry;
  /** In view while `once` was on, so it stays in view. */
  done: boolean;
}

/**
 * Tells if an element is in view, with `IntersectionObserver`. Use it for
 * lazy sections, a "load more" sentinel or a header that changes when the
 * page scrolls.
 *
 * ```tsx
 * const { ref, inView } = useInView({ once: true, rootMargin: '200px' });
 * return <section ref={ref}>{inView ? <Reviews /> : <Skeleton />}</section>;
 * ```
 */
export function useInView<T extends Element = Element>({
  root,
  rootMargin,
  threshold,
  enabled = true,
  once = false,
  initialInView = false,
}: UseInViewOptions = {}): UseInViewResult<T> {
  const [element, setElement] = useState<T | null>(null);
  const [measure, setMeasure] = useState<Measure | null>(null);

  // By content, so an inline array does not start a new observer each render.
  const thresholds = Array.isArray(threshold) ? threshold : [threshold ?? 0];
  const thresholdKey = thresholds.join(',');

  // With `once`, the first time in view is the last, also for a new element.
  const done = once && measure?.done === true;
  const current =
    done || (measure && measure.entry.target === element) ? measure : null;

  useEffect(() => {
    // Do not keep an old or removed element in memory. A finished `once` stays.
    setMeasure((previous) =>
      previous && !previous.done && previous.entry.target !== element
        ? null
        : previous,
    );

    if (
      !enabled ||
      done ||
      !element ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const steps = thresholdKey.split(',').map(Number);
    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!active || entries.length === 0) {
          return;
        }
        // The browser stores thresholds as floats, so 0.7 becomes about
        // 0.6999999. Compare with its value, not ours, or a ratio right at
        // the threshold does not count. The list is sorted.
        const lowest = observer.thresholds[0];
        const isInView = (entry: IntersectionObserverEntry) =>
          entry.isIntersecting && entry.intersectionRatio >= lowest;
        // Entries can come in a batch, like in and then out again. `once`
        // takes the first time in view, so it is not missed.
        const entry =
          (once && entries.find(isInView)) || entries[entries.length - 1];
        const inView = isInView(entry);
        if (once && inView) {
          active = false;
          observer.disconnect();
        }
        // The browser only calls at a threshold, or with the first entry of
        // a new observer, so each entry is news for the caller.
        setMeasure({ inView, entry, done: once && inView });
      },
      { root, rootMargin, threshold: steps },
    );
    observer.observe(element);

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [element, root, rootMargin, thresholdKey, enabled, once, done]);

  // React can give the same element again, as for an inline ref or
  // useForkedRef, which keeps the measure.
  return {
    ref: setElement,
    inView: current ? current.inView : initialInView,
    entry: current ? current.entry : null,
  };
}
