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

export interface UseSwipeToCloseOptions {
  enabled: boolean;
  onClose: () => void;
  /** The panel that follows the finger. It slides out to the left. */
  panelRef: RefObject<HTMLElement | null>;
  /** Fades out while the panel is dragged. */
  overlayRef?: RefObject<HTMLElement | null>;
}

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  dragging: boolean;
  offset: number;
}

/**
 * Lets the user close a panel, such as a mobile menu, by swiping it to the
 * left. Returns event handlers for the panel and its overlay.
 *
 * Vertical moves are left alone, so the panel can still scroll. The panel
 * should have `touch-action: pan-y`.
 */
export function useSwipeToClose({
  enabled,
  onClose,
  panelRef,
  overlayRef,
}: UseSwipeToCloseOptions) {
  const gesture = useRef<Gesture | null>(null);
  const wasDragged = useRef(false);

  // Moves the panel with inline styles, so dragging does not re-render.
  // `null` removes them again, and the CSS transition takes over.
  const setOffset = (offset: number | null) => {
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

    if (panel) {
      panel.style.transition = 'none';
      panel.style.transform = `translateX(${offset}px)`;
    }
    if (overlay) {
      const width = panel?.offsetWidth || 1;
      overlay.style.transition = 'none';
      overlay.style.opacity = `${1 - Math.min(1, -offset / width)}`;
    }
  };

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
      dragging: false,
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

    if (!current.dragging) {
      if (Math.abs(dx) < START_DISTANCE && Math.abs(dy) < START_DISTANCE) {
        return;
      }
      // Mostly vertical, so the user is scrolling.
      if (Math.abs(dy) >= Math.abs(dx)) {
        gesture.current = null;
        return;
      }
      current.dragging = true;
      wasDragged.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    // The panel can only move to the left.
    current.offset = Math.min(0, dx);
    setOffset(current.offset);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }
    gesture.current = null;

    if (!current.dragging) {
      return;
    }

    const duration = Math.max(1, performance.now() - current.startTime);
    const velocity = current.offset / duration;

    setOffset(null);

    if (
      current.offset <= -CLOSE_DISTANCE ||
      (current.offset <= -MIN_FLICK_DISTANCE && velocity <= -CLOSE_VELOCITY)
    ) {
      onClose();
    }
  };

  const onPointerCancel = () => {
    gesture.current = null;
    setOffset(null);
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
