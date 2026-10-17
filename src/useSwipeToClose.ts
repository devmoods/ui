import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useRef,
} from 'react';

// How far the finger must move before we decide between swipe and scroll.
const START_DISTANCE = 10;
// Close when the panel is dragged this far, or flicked this fast.
const CLOSE_DISTANCE = 80;
const CLOSE_VELOCITY = 0.5; // px per ms
const MIN_FLICK_DISTANCE = 20;

export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

export interface UseSwipeToCloseOptions {
  enabled: boolean;
  onClose: () => void;
  /** The panel that follows the finger. */
  panelRef: RefObject<HTMLElement | null>;
  /** Fades out while the panel is dragged. Can be the panel itself. */
  overlayRef?: RefObject<HTMLElement | null>;
  /** The directions the panel can be swiped away in. Defaults to left. */
  directions?: SwipeDirection[];
}

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  axis: 'x' | 'y' | null;
  offset: number;
}

/**
 * Lets the user close a panel, such as a mobile menu or a toast, by swiping
 * it away. Returns event handlers for the panel and its overlay.
 *
 * Moves along an axis with no allowed direction are left alone, so the
 * panel can still scroll that way. Set `touch-action` on the panel to match,
 * for example `pan-y` when it is only swiped sideways.
 */
export function useSwipeToClose({
  enabled,
  onClose,
  panelRef,
  overlayRef,
  directions = ['left'],
}: UseSwipeToCloseOptions) {
  const gesture = useRef<Gesture | null>(null);
  const wasDragged = useRef(false);

  // Moves the panel with inline styles, so dragging does not re-render.
  // `null` removes them again, and the CSS transition takes over.
  const setOffset = (axis: 'x' | 'y', offset: number | null) => {
    const panel = panelRef.current;
    const overlay = overlayRef?.current;

    if (offset == null) {
      for (const element of [panel, overlay]) {
        element?.style.removeProperty('transition');
        element?.style.removeProperty('transform');
        element?.style.removeProperty('opacity');
      }
      return;
    }

    panel?.style.setProperty('transition', 'none');
    panel?.style.setProperty(
      'transform',
      axis === 'x' ? `translateX(${offset}px)` : `translateY(${offset}px)`,
    );
    if (overlay) {
      const size =
        (axis === 'x' ? panel?.offsetWidth : panel?.offsetHeight) || 1;
      overlay.style.transition = 'none';
      overlay.style.opacity = `${1 - Math.min(1, Math.abs(offset) / size)}`;
    }
  };

  // Keeps the offset to the allowed directions on the axis.
  const clampOffset = (axis: 'x' | 'y', delta: number) => {
    const [negative, positive]: SwipeDirection[] =
      axis === 'x' ? ['left', 'right'] : ['up', 'down'];
    if (delta < 0 && !directions.includes(negative)) {
      return 0;
    }
    if (delta > 0 && !directions.includes(positive)) {
      return 0;
    }
    return delta;
  };

  const canSwipeAlong = (axis: 'x' | 'y') =>
    axis === 'x'
      ? directions.includes('left') || directions.includes('right')
      : directions.includes('up') || directions.includes('down');

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (!enabled || !e.isPrimary) {
      return;
    }
    wasDragged.current = false;
    gesture.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      axis: null,
      offset: 0,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }

    const dx = e.clientX - current.startX;
    const dy = e.clientY - current.startY;

    if (current.axis == null) {
      if (Math.abs(dx) < START_DISTANCE && Math.abs(dy) < START_DISTANCE) {
        return;
      }
      const axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      // No swipe that way, so the user is scrolling.
      if (!canSwipeAlong(axis)) {
        gesture.current = null;
        return;
      }
      current.axis = axis;
      wasDragged.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    current.offset = clampOffset(current.axis, current.axis === 'x' ? dx : dy);
    setOffset(current.axis, current.offset);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }
    gesture.current = null;

    if (current.axis == null) {
      return;
    }

    const distance = Math.abs(current.offset);
    const duration = Math.max(1, performance.now() - current.startTime);
    const velocity = distance / duration;

    setOffset(current.axis, null);

    if (
      distance >= CLOSE_DISTANCE ||
      (distance >= MIN_FLICK_DISTANCE && velocity >= CLOSE_VELOCITY)
    ) {
      onClose();
    }
  };

  const onPointerCancel = () => {
    gesture.current = null;
    setOffset('x', null);
  };

  // A drag that ends on a link should not follow the link.
  const onClickCapture = (e: ReactMouseEvent<HTMLElement>) => {
    if (wasDragged.current) {
      wasDragged.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClickCapture,
  };
}
