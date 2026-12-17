import { useEffect, useRef, useState } from 'react';

export interface ElementSize {
  width: number;
  height: number;
}

export interface UseElementSizeOptions {
  /**
   * The box to measure:
   * - `'content-box'` (default): inside the padding, like CSS `width`.
   * - `'border-box'`: with padding and border, like `offsetWidth`.
   * - `'device-pixel-content-box'`: the content box in screen pixels, for
   *   the size of a `<canvas>` buffer. Browsers without it (Safari) get the
   *   content box times `devicePixelRatio`, rounded, also when the window
   *   moves to another screen.
   *
   * Sizes are in CSS pixels and can have decimals, except screen pixels.
   * The border box and screen pixels go along the text: when only the
   * writing mode changes, the browser does not measure again. Give the
   * element a `key` from the writing mode if it can change.
   *
   * A new `box` keeps the last size until the new box is measured, after
   * the next layout, so what needs the size does not blink away.
   */
  box?: ResizeObserverBoxOptions;
  /** `false` stops watching and keeps the last size. Default: `true`. */
  enabled?: boolean;
  /**
   * The size before the first measure: on the server, during hydration,
   * for a new element, and where `ResizeObserver` is missing.
   * Default: `{ width: 0, height: 0 }`.
   */
  initialSize?: ElementSize;
}

export interface UseElementSizeResult<T extends Element> extends ElementSize {
  /** Give it to the element to measure. */
  ref: (element: T | null) => void;
}

interface Measure extends ElementSize {
  target: Element;
}

const noSize: ElementSize = { width: 0, height: 0 };

function sizeOf(
  entry: ResizeObserverEntry,
  box: ResizeObserverBoxOptions,
): ElementSize {
  // Firefox before 92 gave one object, not a list.
  const sizes: readonly ResizeObserverSize[] | ResizeObserverSize | undefined =
    box === 'border-box'
      ? entry.borderBoxSize
      : box === 'device-pixel-content-box'
        ? entry.devicePixelContentBoxSize
        : undefined;
  const size = sizes && ('length' in sizes ? sizes[0] : sizes);
  if (!size) {
    // The content box is already in width and height. Safari has no
    // device-pixel-content-box, so scale it to screen pixels.
    const { width, height } = entry.contentRect;
    if (box !== 'device-pixel-content-box') {
      return { width, height };
    }
    const scale = window.devicePixelRatio || 1;
    return {
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    };
  }
  // The box sizes go along the text. In vertical text, inline is the height.
  const { writingMode } = getComputedStyle(entry.target);
  return /^(vertical|sideways)/.test(writingMode)
    ? { width: size.blockSize, height: size.inlineSize }
    : { width: size.inlineSize, height: size.blockSize };
}

/**
 * The size of an element in pixels, with `ResizeObserver`. Use it for
 * charts, canvases, virtual lists and layouts that depend on the space an
 * element has. For layout alone, prefer CSS container queries.
 *
 * ```tsx
 * const { ref, width, height } = useElementSize<HTMLDivElement>();
 * return <div ref={ref}>{width > 0 && <Chart width={width} height={height} />}</div>;
 * ```
 */
export function useElementSize<T extends Element = Element>({
  box = 'content-box',
  enabled = true,
  initialSize = noSize,
}: UseElementSizeOptions = {}): UseElementSizeResult<T> {
  const [element, setElement] = useState<T | null>(null);
  const [measure, setMeasure] = useState<Measure | null>(null);
  // The same as `measure`, for the observer. It lives longer than one
  // observer, so a new box or `enabled` again does not render the same size.
  const last = useRef<Measure | null>(null);

  useEffect(() => {
    // Do not keep an old or removed element in memory.
    if (last.current && last.current.target !== element) {
      last.current = null;
      setMeasure(null);
    }
    if (!element || !enabled || typeof ResizeObserver === 'undefined') {
      return;
    }

    let active = true;
    let lastEntry: ResizeObserverEntry | null = null;
    const update = () => {
      if (!active || !lastEntry) {
        return;
      }
      const { width, height } = sizeOf(lastEntry, box);
      const previous = last.current;
      // The same size does not set state, so React does not render again.
      if (
        previous?.target === lastEntry.target &&
        Object.is(previous.width, width) &&
        Object.is(previous.height, height)
      ) {
        return;
      }
      last.current = { target: lastEntry.target, width, height };
      setMeasure(last.current);
    };

    const observer = new ResizeObserver((entries) => {
      lastEntry = entries[entries.length - 1] ?? lastEntry;
      update();
    });

    // Safari has no device-pixel-content-box, and throws. sizeOf scales
    // the content box then, so follow devicePixelRatio too: it changes
    // when the window moves to another screen, and the box does not.
    let ratioQuery: MediaQueryList | null = null;
    const watchRatio = () => {
      ratioQuery?.removeEventListener('change', onRatio);
      ratioQuery = window.matchMedia?.(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`,
      );
      ratioQuery?.addEventListener('change', onRatio);
    };
    const onRatio = () => {
      if (active) {
        update();
        watchRatio();
      }
    };
    try {
      observer.observe(element, { box });
    } catch {
      observer.observe(element, { box: 'content-box' });
      watchRatio();
    }

    return () => {
      active = false;
      observer.disconnect();
      ratioQuery?.removeEventListener('change', onRatio);
    };
  }, [element, box, enabled]);

  // A new element is not measured yet. React can give the same element
  // again, as for an inline ref, which keeps the measure.
  const current = measure && measure.target === element ? measure : null;
  return {
    ref: setElement,
    width: current ? current.width : initialSize.width,
    height: current ? current.height : initialSize.height,
  };
}
