import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useRef,
  useState,
} from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// How far the finger must move before we decide between swipe and scroll.
const START_DISTANCE = 10;
// Change month when the days are dragged this part of the width, or
// flicked this fast.
const CHANGE_FRACTION = 0.25;
const CHANGE_VELOCITY = 0.3; // px per ms
const MIN_FLICK_DISTANCE = 20;
// Moving back faster than this when let go keeps the month.
const RETURN_VELOCITY = 0.2; // px per ms
// The speed at release is measured over this last part of the gesture.
const VELOCITY_WINDOW = 100; // ms
// The release animation starts at the speed of the finger and settles
// slowly, like useSwipeToClose.
const MIN_DURATION = 150;
const MAX_DURATION = 350;
const EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';
const EASE_SLOPE = 2.25; // start slope of the easing
// Past the first or last month, the days move at most this far.
const RUBBER_BAND_LIMIT = 60;
const RUBBER_BAND_STIFFNESS = 0.55;
// Used when the width is not known, like in tests.
const FALLBACK_WIDTH = 300;
// The space between two months while they slide. The same as in
// Calendar.module.scss.
const MONTH_GAP = 16;

/** -1 is the month before, 1 the month after. */
export type MonthStep = -1 | 1;

export interface UseSwipeMonthOptions {
  /** The element the days slide inside. Its width is one month. */
  viewportRef: RefObject<HTMLElement | null>;
  /** The element that follows the finger. */
  trackRef: RefObject<HTMLElement | null>;
  /** The month that is shown. A slide that has not ended stops when it
   * changes, like when the parent sets another date. */
  month: Date;
  /** False when the month that way is out of bounds. */
  canGo: (step: MonthStep) => boolean;
  /** Called when a swipe ends on the month that way. */
  onSwipe: (step: MonthStep) => void;
}

interface Settling {
  timeout: ReturnType<typeof setTimeout>;
  step: MonthStep | null;
}

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
  offset: number;
  samples: { time: number; offset: number }[];
}

/**
 * Lets the user change month by swiping the days sideways with a finger or
 * a pen. The mouse uses the buttons. Swipe left for the next month, right
 * for the month before.
 *
 * Returns handlers for the element that takes the gesture, and `swiping`,
 * which is true while the neighbor months should be shown next to the
 * current one. Give that element `touch-action: pan-y`, so the page still
 * scrolls up and down.
 */
export function useSwipeMonth(options: UseSwipeMonthOptions) {
  const { viewportRef, trackRef } = options;
  const [swiping, setSwiping] = useState(false);
  const gesture = useRef<Gesture | null>(null);
  // The click after a swipe, or after a tap on moving days, picks nothing.
  const suppressClick = useRef(false);
  const settling = useRef<Settling | null>(null);
  // The element with inline drag/settle styles. The ref can be gone during
  // unmount or <Activity> hide, so cleanup uses this directly.
  const styledTrack = useRef<HTMLElement | null>(null);
  // The new month is rendered, so the track can go back to the middle.
  const resetOnRender = useRef(false);

  // Called from a timeout, so it must see the latest month.
  const latest = useRef(options);
  useSafeLayoutEffect(() => {
    latest.current = options;
  });

  useSafeLayoutEffect(() => {
    if (resetOnRender.current) {
      resetOnRender.current = false;
      setTransform(null);
    }
  });

  // Another month was shown before the slide ended, so the slide is old.
  const monthTime = options.month.getTime();
  const shownMonth = useRef(monthTime);
  useSafeLayoutEffect(() => {
    if (shownMonth.current === monthTime) {
      return;
    }
    shownMonth.current = monthTime;
    if (settling.current) {
      clearTimeout(settling.current.timeout);
      settling.current = null;
      setTransform(null);
      setSwiping(false);
    }
  }, [monthTime]);

  useSafeLayoutEffect(
    () => () => {
      if (settling.current) {
        clearTimeout(settling.current.timeout);
        settling.current = null;
      }
      gesture.current = null;
      suppressClick.current = false;
      resetOnRender.current = false;
      const track = styledTrack.current ?? trackRef.current;
      if (track) {
        track.style.removeProperty('transition');
        track.style.removeProperty('transform');
      }
      styledTrack.current = null;
      setSwiping(false);
    },
    [],
  );

  // Moves the track with inline styles, so dragging does not re-render.
  // `null` removes them again.
  const setTransform = (offset: number | null, duration = 0) => {
    // The app can remove the track, like when it shows another view after
    // a swipe. Then the styles are cleared on the element that has them.
    if (offset == null) {
      const track = styledTrack.current ?? trackRef.current;
      track?.style.removeProperty('transition');
      track?.style.removeProperty('transform');
      styledTrack.current = null;
      return;
    }
    const track = trackRef.current;
    if (!track) {
      return;
    }
    styledTrack.current = track;
    track.style.transition = duration
      ? `transform ${duration}ms ${EASING}`
      : 'none';
    track.style.transform = `translateX(${offset}px)`;
  };

  const getWidth = () => viewportRef.current?.offsetWidth || FALLBACK_WIDTH;

  const finish = (step: MonthStep | null) => {
    settling.current = null;
    try {
      if (step) {
        // The track is cleared after the new month has rendered, so the old
        // month does not flash back for a frame.
        resetOnRender.current = true;
        latest.current.onSwipe(step);
      } else {
        setTransform(null);
      }
    } finally {
      setSwiping(false);
    }
  };

  // Animates the track to `target`, starting at the speed of the finger.
  const settle = (
    offset: number,
    target: number,
    velocity: number,
    step: MonthStep | null,
  ) => {
    const reduceMotion =
      typeof matchMedia === 'function' &&
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    const distance = Math.abs(target - offset);
    if (reduceMotion || distance < 1) {
      finish(step);
      return;
    }
    const speed = Math.max(0, velocity * Math.sign(target - offset));
    const duration = Math.round(
      Math.min(
        MAX_DURATION,
        Math.max(MIN_DURATION, (EASE_SLOPE * distance) / speed),
      ),
    );
    setTransform(target, duration);
    settling.current = {
      timeout: setTimeout(() => finish(step), duration),
      step,
    };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (!e.isPrimary) {
      return;
    }
    // A touch while the days slide ends the slide at once, so the next
    // swipe can start. The tap itself picks nothing, as the days moved.
    const wasSettling = settling.current;
    if (wasSettling) {
      clearTimeout(wasSettling.timeout);
      finish(wasSettling.step);
    }
    suppressClick.current = wasSettling != null;
    if (e.pointerType === 'mouse' || e.defaultPrevented) {
      return;
    }
    gesture.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dragging: false,
      offset: 0,
      samples: [{ time: performance.now(), offset: 0 }],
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
      // Up and down is a scroll, and the browser takes it.
      if (Math.abs(dy) >= Math.abs(dx)) {
        gesture.current = null;
        return;
      }
      current.dragging = true;
      suppressClick.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setSwiping(true);
    }

    // The swipe is ours. A panel around the calendar that closes by
    // swiping, like the mobile menu, must not move too. Pointer up and
    // cancel still go on, so the panel can let go of the touch.
    e.stopPropagation();

    // Dragging left shows the next month.
    const step: MonthStep = dx < 0 ? 1 : -1;
    current.offset = latest.current.canGo(step)
      ? dx
      : Math.sign(dx) * resist(Math.abs(dx));
    setTransform(current.offset);

    const now = performance.now();
    current.samples.push({ time: now, offset: current.offset });
    while (
      current.samples.length > 2 &&
      now - current.samples[1].time > VELOCITY_WINDOW
    ) {
      current.samples.shift();
    }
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

    // The speed over the last moments of the gesture, so a drag that stops
    // before it is let go is not a flick.
    const now = performance.now();
    const recent = current.samples.filter(
      (sample) => now - sample.time <= VELOCITY_WINDOW,
    );
    const velocity = recent.length
      ? (current.offset - recent[0].offset) / Math.max(1, now - recent[0].time)
      : 0;

    const width = getWidth();
    const distance = Math.abs(current.offset);
    const step: MonthStep = current.offset < 0 ? 1 : -1;
    // Positive when moving away from the start, negative when moving back.
    const outwards = velocity * Math.sign(current.offset);
    const change =
      distance > 0 &&
      latest.current.canGo(step) &&
      outwards > -RETURN_VELOCITY &&
      (distance >= width * CHANGE_FRACTION ||
        (distance >= MIN_FLICK_DISTANCE && outwards >= CHANGE_VELOCITY));

    if (change) {
      settle(current.offset, -step * (width + MONTH_GAP), velocity, step);
    } else {
      settle(current.offset, 0, velocity, null);
    }
  };

  const onPointerCancel = (e: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }
    gesture.current = null;
    // No click comes after a cancel.
    suppressClick.current = false;
    if (current.dragging) {
      settle(current.offset, 0, 0, null);
    }
  };

  // A touch swipe makes no click, so the flag can still be set when the
  // user later picks a day with a screen reader or the keyboard. That click
  // has no pointer (detail 0) and goes through.
  const onClickCapture = (e: ReactMouseEvent<HTMLElement>) => {
    const suppress = suppressClick.current;
    suppressClick.current = false;
    if (suppress && e.detail > 0) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return {
    swiping,
    swipeHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onClickCapture,
    },
  };
}

// The distance a rubber band moves for a distance of the finger. It starts
// at half the speed and never reaches the limit.
const resist = (distance: number) =>
  RUBBER_BAND_LIMIT *
  (1 - 1 / ((RUBBER_BAND_STIFFNESS * distance) / RUBBER_BAND_LIMIT + 1));
