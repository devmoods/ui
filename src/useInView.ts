import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseInViewOptions {
  /** The element to measure against. Default: the viewport. */
  root?: Element | Document | null;
  /** Grows or shrinks the root, like CSS margin: `'200px 0px'`. */
  rootMargin?: string;
  /**
   * How much of the element must show to count as in view, from 0 to 1.
   * With an array, `entry` also updates at each step. Default: 0.
   */
  threshold?: number | number[];
  /** `false` stops watching and keeps the last value. Default: `true`. */
  enabled?: boolean;
  /** Stop watching the first time the element is in view. */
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
  // The last measure, read by the observer. React renders again even when
  // an updater gives back the same state, so compare before setting it.
  const lastMeasure = useRef<Measure | null>(null);

  // By content, so an inline array does not start a new observer each render.
  const thresholds = Array.isArray(threshold) ? threshold : [threshold ?? 0];
  const thresholdKey = thresholds.join(',');

  // With `once`, the first time in view is the last.
  const done = once && measure?.inView === true;
  const current =
    done || (measure && measure.entry.target === element) ? measure : null;

  useEffect(() => {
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
        const entry = entries[entries.length - 1];
        if (!active || !entry) {
          return;
        }
        const inView =
          entry.isIntersecting &&
          steps.some((step) => entry.intersectionRatio >= step);
        if (once && inView) {
          active = false;
          observer.disconnect();
        }
        // No new render when nothing the caller can see has changed.
        const previous = lastMeasure.current;
        if (
          previous &&
          previous.inView === inView &&
          previous.entry.target === entry.target &&
          previous.entry.intersectionRatio === entry.intersectionRatio
        ) {
          return;
        }
        lastMeasure.current = { inView, entry };
        setMeasure(lastMeasure.current);
      },
      { root, rootMargin, threshold: steps },
    );
    observer.observe(element);

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [element, root, rootMargin, thresholdKey, enabled, once, done]);

  const ref = useCallback((node: T | null) => setElement(node), []);

  return {
    ref,
    inView: current ? current.inView : initialInView,
    entry: current ? current.entry : null,
  };
}
