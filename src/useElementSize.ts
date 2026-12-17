import { useCallback, useEffect, useState } from 'react';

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
   *   content box times `devicePixelRatio`, rounded.
   *
   * Sizes are in CSS pixels and can have decimals, except screen pixels.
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

  useEffect(() => {
    if (!element) {
      // Do not keep a removed element in memory.
      setMeasure(null);
      return;
    }
    if (!enabled || typeof ResizeObserver === 'undefined') {
      return;
    }

    let active = true;
    let last: ElementSize | null = null;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!active || !entry) {
        return;
      }
      const next = sizeOf(entry, box);
      // The same size does not set state, so React does not render again.
      if (
        last &&
        Object.is(last.width, next.width) &&
        Object.is(last.height, next.height)
      ) {
        return;
      }
      last = next;
      setMeasure({ target: entry.target, ...next });
    });
    try {
      observer.observe(element, { box });
    } catch {
      // Safari has no device-pixel-content-box, and throws. sizeOf scales
      // the content box instead.
      observer.observe(element, { box: 'content-box' });
    }

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [element, box, enabled]);

  const ref = useCallback((node: T | null) => {
    setElement(node);
    // A new element is not measured yet. React can call this with null and
    // then the same element again, as for an inline ref: that keeps the
    // measure. The effect clears it when no element is left.
    if (node) {
      setMeasure((previous) => (previous?.target === node ? previous : null));
    }
  }, []);

  const current = measure && measure.target === element ? measure : null;
  return {
    ref,
    width: current ? current.width : initialSize.width,
    height: current ? current.height : initialSize.height,
  };
}
