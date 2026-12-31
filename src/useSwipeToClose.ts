import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// How far the finger must move before we decide between swipe and scroll.
const START_DISTANCE = 10;
// A drag that goes before a scroll must be taken sooner, or the browser starts
// to scroll. Not at the first pixel, as a scroll up or down can start a bit to
// the side.
const EARLY_START_DISTANCE = 4;
// Close when the panel is dragged this far, or flicked this fast.
const CLOSE_DISTANCE = 80;
const CLOSE_VELOCITY = 0.5; // px per ms
// Moving back faster than this when let go keeps the panel open.
const RETURN_VELOCITY = 0.2; // px per ms
const MIN_FLICK_DISTANCE = 20;
// The speed at release is measured over this last part of the gesture.
const VELOCITY_WINDOW = 100; // ms
// The release animation. It starts at the speed of the finger and settles
// slowly, like the sheets in iOS.
const MIN_DURATION = 200;
const MAX_DURATION = 500;
const EASE_SLOPE = 2.25; // start slope of cubic-bezier(0.32, 0.72, 0, 1)
// A rubber band never moves the panel further than this the wrong way.
const RUBBER_BAND_LIMIT = 60;
const RUBBER_BAND_STIFFNESS = 0.55;

// A drag that starts on these selects text or moves a value, so it is not
// a swipe. Inputs like a checkbox, radio or button take no drag.
const NO_SWIPE = [
  `input:not(${[
    'checkbox',
    'radio',
    'button',
    'submit',
    'reset',
    'image',
    'color',
    'file',
  ]
    .map((type) => `[type='${type}']`)
    .join(', ')})`,
  'textarea',
  'select',
  "[contenteditable]:not([contenteditable='false'])",
  "[role='slider']",
].join(', ');

export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

/** An element that moves with the panel, and its styles right now. */
export type SwipeFollower = [
  element: HTMLElement,
  styles: { transform?: string; opacity?: string },
];

export interface UseSwipeToCloseOptions {
  enabled: boolean;
  onClose: () => unknown;
  /** For controlled navigation. Wait for the slide before asking to close,
   * and tell the view when its off-screen controls must be inert. */
  onParkedChange?: (parked: boolean) => void;
  /** The panel that follows the finger. */
  panelRef: RefObject<HTMLElement | null>;
  /** Fades out while the panel is dragged. Can be the panel itself. */
  overlayRef?: RefObject<HTMLElement | null>;
  /** Decide at pointer down for a gesture that can only start at an edge.
   * Return an empty array to leave the gesture alone. Defaults to left. */
  directions?:
    | SwipeDirection[]
    | ((event: ReactPointerEvent<HTMLElement>) => SwipeDirection[]);
  /** Gap in pixels from the panel to the screen edge, e.g. a keyboard. */
  closeInset?: number;
  /**
   * Let the panel move a little the other way too, with more resistance the
   * further it goes, like in iOS. The panel needs room for it, like a bottom
   * sheet that has background below its edge.
   */
  rubberBand?: boolean;
  /**
   * Keep the panel open, for example while it saves. A swipe gives a little,
   * with resistance when `rubberBand` is on, and springs back.
   */
  locked?: boolean;
  /**
   * With `locked` and `rubberBand`: the swipe would have closed the panel. It
   * springs back, and this can ask the user something, like sheets in iOS.
   */
  onLockedClose?: () => unknown;
  /**
   * For a panel at the bottom edge with more than one height. It is dragged
   * between them, and closes from the smallest.
   */
  sizes?: SwipeSizes;
  /**
   * Close when the panel is let go past this part of its size, like 0.5 for
   * half. Without it, 80px is enough on every screen. A flick closes too.
   */
  closeFraction?: number;
  /**
   * Leave a drag that starts the other way to the content, like a row that
   * is swiped open to the left.
   */
  forwardOnly?: boolean;
  /**
   * Let the browser scroll until the drag is surely a swipe, as blocking the
   * first move stops the whole scroll. For a swipe that can start anywhere on
   * a page.
   */
  waitForSwipe?: boolean;
  /**
   * Whether this drag goes before what scrolls the same way under the finger,
   * like one from the edge of the screen. It does not wait as long then, as the
   * browser would start to scroll in the meantime. Asked at pointer down.
   */
  winsOverScroll?: (event: ReactPointerEvent<HTMLElement>) => boolean;
  /**
   * The elements that move with the panel, like the page under it in a
   * stack. `progress` is 0 when the panel is in place, and 1 when it is out.
   * They get the same curve as the panel when it is let go.
   */
  follow?: (progress: number) => SwipeFollower[];
}

export interface SwipeSizes {
  /** As CSS lengths, the smallest first. */
  heights: string[];
  /**
   * The one it has now. The CSS of the panel sets it, and this hook only
   * animates from one to the next.
   */
  current: string;
  onChange: (height: string) => void;
}

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  target: Element;
  root: Element;
  /** True while the panel, and not the browser, takes the finger's moves. */
  blocksScroll: boolean;
  /** Goes before what scrolls under the finger. */
  winsOverScroll: boolean;
  axis: 'x' | 'y' | null;
  /** Where the panel was when the drag started, if it was still moving. */
  base: number;
  offset: number;
  samples: { time: number; offset: number }[];
  /** With `sizes`, how much of the panel showed when the drag started. */
  visible: number;
  /** The `sizes` in pixels. */
  heights: number[];
  /** With `sizes`, if a drag up makes the panel taller. Null: not measured. */
  canGrow: boolean | null;
}

interface Release {
  axis: 'x' | 'y';
  closing: boolean;
  timeout?: ReturnType<typeof setTimeout>;
}

/**
 * Lets the user close a panel, such as a mobile menu or a toast, by swiping
 * it away. Returns event handlers for the panel and its overlay.
 *
 * Moves along an axis with no allowed direction are left alone, so the
 * panel can still scroll that way. Set `touch-action` on the panel to match,
 * for example `pan-y` when it is only swiped sideways.
 *
 * A swipe that starts in a scroll area moves the panel only when the area
 * cannot scroll that way, for example a swipe down when it is at the top.
 * A drag that starts in a text field, an editable area or a slider is left
 * to it.
 */
export function useSwipeToClose({
  enabled,
  onClose,
  onParkedChange,
  panelRef,
  overlayRef,
  directions: getDirections = ['left'],
  closeInset = 0,
  rubberBand = false,
  locked = false,
  onLockedClose,
  sizes,
  closeFraction,
  forwardOnly = false,
  waitForSwipe = false,
  winsOverScroll,
  follow,
}: UseSwipeToCloseOptions) {
  const gesture = useRef<Gesture | null>(null);
  const directions = useRef<SwipeDirection[]>([]);
  const wasDragged = useRef(false);
  const releasing = useRef<Release | null>(null);
  const latestClose = useRef(onClose);
  const latestParkedChange = useRef(onParkedChange);
  // The elements that have inline styles from a drag or a release.
  const styled = useRef(new Set<HTMLElement>());

  // The panel while it has an inline height from a drag or a release. Other
  // panels can have a height from the app, which must stay.
  const resized = useRef<HTMLElement | null>(null);
  // The size the panel has, or is on its way to.
  const settled = useRef(sizes?.current);
  const wasLocked = useRef(locked);
  const allHeights = sizes?.heights.join();
  const measuredHeights = useRef(allHeights);

  // Stops the browser from scrolling while the panel follows the finger.
  // React adds touch listeners as passive, so they cannot do this. It must be
  // in place before the touch starts. A touch move goes to the element the
  // touch started on, so it is only on the panel and the overlay: a listener
  // like this makes the browser wait for the page before it scrolls.
  const [onTouchMove] = useState(() => (e: TouchEvent) => {
    if (gesture.current?.blocksScroll && e.cancelable) {
      e.preventDefault();
    }
  });
  const listening = useRef<HTMLElement[]>([]);
  // After every render, as the elements can change. A panel in a portal can
  // come later, and first be a hidden placeholder, so until it is shown,
  // this looks again each frame. That is before the user can touch it.
  useEffect(() => {
    let frame = 0;
    let frames = 0;
    const sync = () => {
      const wanted = enabled ? [panelRef.current, overlayRef?.current] : [];
      const elements = wanted.filter(
        (element, index): element is HTMLElement =>
          !!element && wanted.indexOf(element) === index,
      );
      const old = listening.current;
      if (
        elements.length !== old.length ||
        elements.some((element, index) => element !== old[index])
      ) {
        for (const element of old) {
          element.removeEventListener('touchmove', onTouchMove);
        }
        for (const element of elements) {
          element.addEventListener('touchmove', onTouchMove, {
            passive: false,
          });
        }
        listening.current = elements;
      }
      const isShown = (element: HTMLElement | null | undefined) =>
        !!element?.isConnected && !element.hidden;
      const waiting =
        enabled &&
        (!isShown(panelRef.current) ||
          (overlayRef != null && !isShown(overlayRef.current)));
      // About a second, for a panel that never shows.
      if (waiting && frames++ < 60) {
        frame = requestAnimationFrame(sync);
      }
    };
    sync();
    return () => cancelAnimationFrame(frame);
  });
  useEffect(
    () => () => {
      for (const element of listening.current) {
        element.removeEventListener('touchmove', onTouchMove);
      }
      listening.current = [];
    },
    [onTouchMove],
  );

  // Invalidate the release even when its transition or callback is pending.
  const stopRelease = () => {
    if (releasing.current) {
      clearTimeout(releasing.current.timeout);
      releasing.current = null;
    }
  };

  // Turned off, for example when the panel is closed another way while a
  // finger is on it: the drag ends, and the CSS places the panel. A release
  // to a closed CSS position is left to finish. A pending pop is cancelled.
  // Turned on again, for example when the panel opens right after it was
  // swiped away: the styles of that close would keep it hidden until their
  // timer runs, so they are removed now.
  // Closed another way while it springs back or changes size: the slide out
  // starts from where it is, with the height it has.
  const wasEnabled = useRef(enabled);
  useSafeLayoutEffect(() => {
    latestClose.current = onClose;
    latestParkedChange.current = onParkedChange;
    const mustSpringBack =
      (locked && !wasLocked.current) || allHeights !== measuredHeights.current;
    wasLocked.current = locked;
    measuredHeights.current = allHeights;

    // It is not a panel with sizes any more, like a sheet that is now
    // centered. The CSS decides the height, also when it opens again.
    if (!sizes && resized.current) {
      gesture.current = null;
      stopRelease();
      clearStyles();
    }

    if (enabled === wasEnabled.current) {
      // A drag measured the heights from before, so it can not go on.
      if (enabled && mustSpringBack) {
        springBack();
      }
      followSize();
      return;
    }
    settled.current = sizes?.current;
    wasEnabled.current = enabled;
    if (!enabled) {
      wasDragged.current = false;
      if (onParkedChange && releasing.current) {
        stopRelease();
        clearStyles();
        latestParkedChange.current?.(false);
      }
      if (gesture.current) {
        const { axis } = gesture.current;
        gesture.current = null;
        if (axis) {
          clearStyles();
        }
      } else if (releasing.current && !releasing.current.closing) {
        const panel = resized.current;
        const height = panel?.offsetHeight;
        stopRelease();
        clearStyles();
        if (panel) {
          setHeight(panel, `${height}px`);
        }
      }
    } else if (releasing.current?.closing || resized.current) {
      stopRelease();
      clearStyles();
    }
  });

  // When the panel is removed, or hidden by <Activity> which keeps the DOM,
  // stop the drag and the release, and let the CSS place it again. The refs
  // can be gone by now, so this uses the elements that were styled.
  useSafeLayoutEffect(() => {
    const elements = styled.current;
    return () => {
      gesture.current = null;
      clearTimeout(releasing.current?.timeout);
      releasing.current = null;
      removeStyles(elements);
      elements.clear();
      resized.current?.style.removeProperty('height');
      resized.current = null;
      latestParkedChange.current?.(false);
    };
  }, []);

  // Removes the inline styles, so the CSS takes over.
  const clearStyles = () => {
    removeStyles([...styled.current, panelRef.current, overlayRef?.current]);
    styled.current.clear();
    resized.current?.style.removeProperty('height');
    resized.current = null;
  };

  const setHeight = (panel: HTMLElement, height: string) => {
    resized.current = panel;
    panel.style.height = height;
  };

  // Moves the panel with inline styles, so dragging does not re-render.
  // `null` removes them again, and the CSS takes over.
  const setOffset = (axis: 'x' | 'y', offset: number | null) => {
    const panel = panelRef.current;
    const overlay = overlayRef?.current;

    if (offset == null) {
      clearStyles();
      return;
    }

    // Pulling the wrong way does not fade the overlay.
    const distance = isAllowed(axis, offset) ? Math.abs(offset) : 0;
    const progress =
      overlay || follow ? Math.min(1, distance / getCloseDistance(axis)) : 0;
    markStyled(panel, overlay);
    panel?.style.setProperty('transition', 'none');
    panel?.style.setProperty('transform', translate(axis, `${offset}px`));
    if (overlay) {
      overlay.style.transition = 'none';
      overlay.style.opacity = `${1 - progress}`;
    }
    moveFollowers(progress, 'none');
  };

  // Without a transition they keep the one they have.
  const moveFollowers = (progress: number, transition?: string) => {
    for (const [element, followerStyles] of follow?.(progress) ?? []) {
      markStyled(element);
      if (transition) {
        element.style.transition = transition;
      }
      Object.assign(element.style, followerStyles);
    }
  };

  const markStyled = (...elements: (HTMLElement | null | undefined)[]) => {
    for (const element of elements) {
      if (element) {
        styled.current.add(element);
      }
    }
  };

  const getCloseDistance = (axis: 'x' | 'y') => {
    const panel = panelRef.current;
    const size = axis === 'x' ? panel?.offsetWidth : panel?.offsetHeight;
    return (size || 1) + closeInset;
  };

  const getSwipeDistance = (axis: 'x' | 'y') => {
    const panel = panelRef.current;
    const size = axis === 'x' ? panel?.offsetWidth : panel?.offsetHeight;
    // No size when nothing is laid out, like in the tests of an app.
    return closeFraction && size ? closeFraction * size : CLOSE_DISTANCE;
  };

  // Ends the drag with an animation that starts at the speed of the finger,
  // so the panel does not jump or stop when it is let go. When closing, the
  // panel ends where its closed CSS puts it (its size plus any gap), so the
  // inline styles can be removed after without a jump.
  const release = (
    axis: 'x' | 'y',
    offset: number,
    velocity: number,
    closing: boolean,
  ) => {
    const panel = panelRef.current;
    const overlay = overlayRef?.current;
    const direction = Math.sign(offset);

    if (prefersReducedMotion()) {
      stopRelease();
      setOffset(axis, null);
      return;
    }

    const distance = closing
      ? Math.max(1, getCloseDistance(axis) - Math.abs(offset))
      : Math.max(1, Math.abs(offset));
    // The speed towards the end position, in px per ms.
    const speed = Math.max(
      0,
      closing ? velocity * direction : -velocity * direction,
    );
    const { duration, easing } = releaseEasing(distance, speed);

    // These replace the transitions in the CSS. A panel or overlay that the
    // CSS hides with `visibility` when closed would then go at once, so
    // they stay visible until the slide ends.
    const keepVisible = closing ? `, visibility ${duration}ms` : '';
    const target = closeInset
      ? `calc(${direction * 100}% + ${direction * closeInset}px)`
      : `${direction * 100}%`;
    markStyled(panel, overlay);
    panel?.style.setProperty('transition', `transform ${easing}${keepVisible}`);
    panel?.style.setProperty(
      'transform',
      translate(axis, closing ? target : '0px'),
    );
    if (overlay) {
      overlay.style.transition =
        overlay === panel
          ? `transform ${easing}, opacity ${easing}${keepVisible}`
          : `opacity ${easing}${keepVisible}`;
      overlay.style.opacity = closing ? '0' : '1';
    }
    moveFollowers(closing ? 1 : 0, `transform ${easing}, opacity ${easing}`);

    stopRelease();
    if (closing && onParkedChange) {
      // The timer for panels with a closed CSS position would bring this
      // one back on screen, even if the transition were still running.
      const slide = transformTransition(panel);
      if (!slide) {
        clearStyles();
      }
      return slide;
    }
    releasing.current = {
      axis,
      closing,
      timeout: setTimeout(() => {
        releasing.current = null;
        setOffset(axis, null);
      }, duration),
    };
  };

  // With `sizes`: shows this much of the panel. Between the sizes its height
  // changes, so the content and a footer always fit. Outside them it moves.
  const setVisible = (visible: number, heights: number[]) => {
    const panel = panelRef.current;
    if (!panel) {
      return;
    }
    const height = clamp(visible, heights[0], heights.at(-1)!);
    setHeight(panel, `${height}px`);
    setOffset('y', height - visible);
  };

  // With `sizes`: slides to one of them, from what shows now.
  const slideToSize = (
    { heights, current, onChange }: SwipeSizes,
    visible: number,
    target: string,
    velocity: number,
  ) => {
    settled.current = target;
    stopRelease();

    const panel = panelRef.current;
    if (!panel || prefersReducedMotion()) {
      clearStyles();
    } else {
      const measured = measureHeights(panel, heights);
      const height = measured[heights.indexOf(target)];
      setVisible(visible, measured);
      // The transition starts from the styles the browser has seen.
      void panel.offsetHeight;

      const distance = Math.max(1, Math.abs(height - visible));
      const speed = Math.max(0, velocity * Math.sign(visible - height));
      const { duration, easing } = releaseEasing(distance, speed);
      panel.style.transition = `transform ${easing}, height ${easing}`;
      panel.style.transform = translate('y', '0px');
      setHeight(panel, target);
      const overlay = overlayRef?.current;
      if (overlay) {
        overlay.style.transition = `opacity ${easing}`;
        overlay.style.opacity = '1';
      }
      releasing.current = {
        axis: 'y',
        closing: false,
        timeout: setTimeout(() => {
          releasing.current = null;
          clearStyles();
        }, duration),
      };
    }
    if (target !== current) {
      onChange(target);
    }
  };

  // How much of the panel shows now, also while it moves.
  const getVisible = (panel: HTMLElement) =>
    panel.offsetHeight - (releasing.current ? getCurrentOffset('y') : 0);

  // The size changed another way than with a drag, like with the keyboard.
  // The CSS has the new height already, so slide to it from the old one.
  const followSize = () => {
    const from = settled.current;
    const panel = panelRef.current;
    settled.current = sizes?.current;
    if (!sizes || !from || !panel || from === sizes.current || !enabled) {
      return;
    }
    // A finger on the panel decides itself where it ends.
    if (gesture.current?.axis) {
      return;
    }
    const visible = releasing.current
      ? getVisible(panel)
      : measureHeights(panel, [from])[0];
    slideToSize(sizes, visible, sizes.current, 0);
  };

  // Ends the drag and puts the panel back where it was.
  const springBack = () => {
    const current = gesture.current;
    if (!current?.axis) {
      return;
    }
    gesture.current = null;
    if (sizes && current.heights.length > 0) {
      slideToSize(sizes, current.visible - current.offset, sizes.current, 0);
    } else if (current.offset !== 0) {
      release(current.axis, current.offset, 0, false);
    }
  };

  // The heights in pixels, with the limits in the CSS of the panel. Stops a
  // slide that runs, so read where the panel is first.
  const measureHeights = (panel: HTMLElement, heights: string[]) => {
    markStyled(panel);
    panel.style.transition = 'none';
    return heights.map((height) => {
      setHeight(panel, height);
      return panel.offsetHeight;
    });
  };

  // Above a keyboard the sizes can be equally tall. Then a drag up scrolls
  // the content, as the panel has no more room.
  const canGrow = ({ heights, current }: SwipeSizes) => {
    const panel = panelRef.current;
    const largest = heights.at(-1)!;
    if (!panel || current === largest) {
      return false;
    }
    // Measuring would stop the slide. The drag catches it instead.
    if (releasing.current) {
      return true;
    }

    const [tallest, height] = measureHeights(panel, [largest, current]);
    clearStyles();
    return height < tallest;
  };

  // Where the panel is now, while a release animation runs.
  const getCurrentOffset = (axis: 'x' | 'y') => {
    const panel = panelRef.current;
    if (!panel) {
      return 0;
    }
    const transform = getComputedStyle(panel).transform;
    const matrix = /matrix\(([^)]+)\)/.exec(transform);
    if (matrix) {
      const values = matrix[1].split(',').map(Number);
      return axis === 'x' ? values[4] : values[5];
    }
    const px = /translate[XY]\((-?[\d.]+)px\)/.exec(transform);
    return px ? Number(px[1]) : 0;
  };

  const isAllowed = (axis: 'x' | 'y', delta: number) =>
    locked && delta !== 0 ? false : isDirection(axis, delta);

  const isDirection = (axis: 'x' | 'y', delta: number) => {
    const [negative, positive]: SwipeDirection[] =
      axis === 'x' ? ['left', 'right'] : ['up', 'down'];
    return delta < 0
      ? directions.current.includes(negative)
      : delta > 0
        ? directions.current.includes(positive)
        : true;
  };

  // Keeps the offset to the allowed directions on the axis, or lets it go a
  // little the other way with the rubber band.
  const clampOffset = (axis: 'x' | 'y', delta: number) => {
    if (isAllowed(axis, delta)) {
      return delta;
    }
    return rubberBand ? Math.sign(delta) * resist(Math.abs(delta)) : 0;
  };

  // With `sizes`: how much of the panel shows for a distance of the finger.
  // It gives a little above the largest size, and also below the smallest
  // when it can not close.
  const clampVisible = (visible: number, heights: number[]) => {
    const smallest = heights[0];
    const largest = heights.at(-1)!;
    if (visible > largest) {
      return largest + (rubberBand ? resist(visible - largest) : 0);
    }
    if (visible < smallest && !isAllowed('y', 1)) {
      return smallest - (rubberBand ? resist(smallest - visible) : 0);
    }
    return visible;
  };

  // The finger's distance for an offset, the opposite of clampOffset.
  const unclampOffset = (axis: 'x' | 'y', offset: number) =>
    isAllowed(axis, offset)
      ? offset
      : Math.sign(offset) * unresist(Math.abs(offset));

  // Whether the drag would have closed the panel if it was not locked. The
  // panel gives only a little, so this is about where the finger is.
  const triedToClose = (
    current: Gesture,
    samples: Gesture['samples'],
    now: number,
  ) => {
    const axis = current.axis!;
    const [smallest] = current.heights;

    const fingerAt = (offset: number) => {
      if (smallest == null) {
        return unclampOffset(axis, offset);
      }
      const below = smallest - (current.visible - offset);
      return below > 0 ? offset - below + unresist(below) : offset;
    };

    const finger = fingerAt(current.offset);
    const velocity = speedOf(
      samples.map(({ time, offset }) => ({ time, offset: fingerAt(offset) })),
      finger,
      now,
    );
    if (!isDirection(axis, finger)) {
      return false;
    }
    return smallest == null
      ? isFarOrFast(axis, finger, velocity)
      : pickSize(
          current.visible - finger,
          velocity,
          Math.abs(finger),
          current.heights,
        ) < 0;
  };

  const isFarOrFast = (axis: 'x' | 'y', offset: number, velocity: number) => {
    const distance = Math.abs(offset);
    // Positive when moving away from the start, negative when moving back.
    const outwards = velocity * Math.sign(offset);
    return (
      outwards > -RETURN_VELOCITY &&
      (distance >= getSwipeDistance(axis) ||
        (distance >= MIN_FLICK_DISTANCE && outwards >= CLOSE_VELOCITY))
    );
  };

  const canSwipeAlong = (axis: 'x' | 'y') =>
    axis === 'x'
      ? directions.current.includes('left') ||
        directions.current.includes('right')
      : directions.current.includes('up') ||
        directions.current.includes('down');

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    // A new tap is not the click from a previous drag, even if the new
    // pointer starts outside the edge or on a field.
    if (e.isPrimary) {
      wasDragged.current = false;
    }
    // A panel on its way out cannot be caught.
    if (
      !enabled ||
      !e.isPrimary ||
      e.defaultPrevented ||
      releasing.current?.closing
    ) {
      return;
    }
    // The closest one decides: a part of an editable area that is not
    // editable can be swiped.
    const target = e.target as Element;
    const noSwipe = target.closest(`${NO_SWIPE}, [contenteditable='false']`);
    if (
      noSwipe &&
      noSwipe.getAttribute('contenteditable') !== 'false' &&
      e.currentTarget.contains(noSwipe)
    ) {
      return;
    }
    directions.current =
      typeof getDirections === 'function' ? getDirections(e) : getDirections;
    if (!directions.current.length) {
      return;
    }
    const now = performance.now();
    gesture.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      target,
      root: e.currentTarget,
      blocksScroll: false,
      winsOverScroll: winsOverScroll?.(e) ?? false,
      axis: null,
      base: 0,
      offset: 0,
      samples: [{ time: now, offset: 0 }],
      visible: 0,
      heights: [],
      canGrow: null,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }
    // The mouse button was let go where the panel did not see it, outside
    // the panel before the swipe started. End the gesture, so moving the
    // mouse back over the panel does not drag it.
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      onPointerCancel(e);
      return;
    }

    const dx = e.clientX - current.startX;
    const dy = e.clientY - current.startY;

    if (current.axis == null) {
      const axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      // No swipe that way, or a scroll area takes it, so the user is
      // scrolling. Until the move is long enough to be sure, the touch
      // listener above stops the browser only for moves the panel takes.
      const delta = axis === 'x' ? dx : dy;
      const isSure =
        Math.abs(dx) >= START_DISTANCE || Math.abs(dy) >= START_DISTANCE;
      const isEarly =
        current.winsOverScroll &&
        Math.max(Math.abs(dx), Math.abs(dy)) >= EARLY_START_DISTANCE;
      const waits = waitForSwipe || current.winsOverScroll;
      if (waits && !isSure && !isEarly) {
        return;
      }
      // A panel that can grow does that before its content scrolls.
      if (sizes && axis === 'y' && dy < 0) {
        current.canGrow ??= canGrow(sizes);
      }
      const grows = axis === 'y' && dy < 0 && current.canGrow === true;
      const isSwipe =
        canSwipeAlong(axis) &&
        (!forwardOnly || isAllowed(axis, delta)) &&
        (grows || current.winsOverScroll || !canScroll(current, axis, delta));
      current.blocksScroll = isSwipe && (dx !== 0 || dy !== 0);
      if (!isSure) {
        return;
      }
      if (!isSwipe) {
        gesture.current = null;
        return;
      }
      current.axis = axis;
      wasDragged.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);

      // The panel is still springing back. Catch it where it is, so it does
      // not jump to the finger. On the other axis it starts from 0. Either
      // way the end of the spring back must not reset the new drag.
      const panel = panelRef.current;
      if (sizes && axis === 'y' && panel) {
        const visible = getVisible(panel);
        current.base = releasing.current ? -dy : 0;
        current.heights = measureHeights(panel, sizes.heights);
        const largest = current.heights.at(-1)!;
        current.visible =
          visible > largest ? largest + unresist(visible - largest) : visible;
      } else if (releasing.current?.axis === axis) {
        current.base =
          unclampOffset(axis, getCurrentOffset(axis)) -
          (axis === 'x' ? dx : dy);
      }
      stopRelease();
    }

    const distance = current.base + (current.axis === 'x' ? dx : dy);
    if (current.heights.length > 0) {
      const visible = clampVisible(current.visible - distance, current.heights);
      current.offset = current.visible - visible;
      setVisible(visible, current.heights);
    } else {
      current.offset = clampOffset(current.axis, distance);
      setOffset(current.axis, current.offset);
    }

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

    if (current.axis == null) {
      return;
    }

    // The speed over the last moments of the gesture, so a drag that stops
    // before it is let go is not a flick.
    const now = performance.now();
    const recent = current.samples.filter(
      (sample) => now - sample.time <= VELOCITY_WINDOW,
    );
    const velocity = speedOf(recent, current.offset, now);
    const isLockedClose =
      locked && !!onLockedClose && triedToClose(current, recent, now);

    const distance = Math.abs(current.offset);
    const { heights } = current;
    if (heights.length > 0 && sizes) {
      const visible = current.visible - current.offset;
      const index = pickSize(visible, velocity, distance, heights);
      if (index < 0 && isAllowed('y', 1)) {
        // It closes from the smallest size, also when a drag went past it.
        setVisible(visible, heights);
        release('y', Math.max(1, heights[0] - visible), velocity, true);
        settled.current = sizes.heights[0];
        if (sizes.current !== sizes.heights[0]) {
          sizes.onChange(sizes.heights[0]);
        }
        onClose();
      } else {
        const target = Math.max(0, index);
        const own = sizes.heights.indexOf(sizes.current);
        slideToSize(
          sizes,
          visible,
          // Equally tall for now, so the user did not pick another one.
          sizes.heights[heights[target] === heights[own] ? own : target],
          velocity,
        );
        if (isLockedClose) {
          onLockedClose();
        }
      }
      return;
    }
    const shouldClose =
      isAllowed(current.axis, current.offset) &&
      isFarOrFast(current.axis, current.offset, velocity);

    if (distance === 0) {
      setOffset(current.axis, null);
      return;
    }

    const slide = release(current.axis, current.offset, velocity, shouldClose);
    if (!shouldClose) {
      if (isLockedClose) {
        onLockedClose();
      }
      return;
    }
    if (!onParkedChange) {
      onClose();
      return;
    }

    // Even without motion, a second swipe must wait for the app's decision.
    const held = { axis: current.axis, closing: true };
    releasing.current = held;
    const request = async () => {
      if (slide) {
        await slide.finished;
        if (releasing.current !== held) {
          return;
        }
        latestParkedChange.current?.(true);
      }
      return latestClose.current();
    };

    const restore = async () => {
      if (!slide) {
        return;
      }
      // Give React time to commit a pop. If the app kept the view, return
      // it to its place before putting its controls back in the tab order.
      await new Promise((resolve) => requestAnimationFrame(resolve));
      // The app can also remove the panel while it decides.
      const panel = panelRef.current;
      if (releasing.current === held && panel) {
        panel.style.transform = translate(held.axis, '0px');
        moveFollowers(0);
        await transformTransition(panel)?.finished;
      }
    };

    const finish = () => {
      if (releasing.current === held) {
        stopRelease();
        clearStyles();
        latestParkedChange.current?.(false);
      }
    };
    // A cancelled slide skips the request. A rejection keeps the view.
    void request().then(restore, restore).then(finish, finish);
  };

  const onPointerCancel = (e: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    // Another finger that is cancelled does not end the swipe.
    if (current && e.pointerId !== current.pointerId) {
      return;
    }
    // No click follows a cancelled gesture, so the next click is not a drag.
    wasDragged.current = false;
    const wasMoved = current?.axis && current.offset !== 0;
    springBack();
    gesture.current = null;
    if (!wasMoved && !releasing.current) {
      setOffset('x', null);
    }
  };

  // A drag that ends on a link should not follow the link. A touch swipe
  // makes no click, so the flag can still be set when the user later presses
  // Enter on a link. That click has no pointer (detail 0) and goes through.
  const onClickCapture = (e: ReactMouseEvent<HTMLElement>) => {
    const dragged = wasDragged.current;
    wasDragged.current = false;
    if (dragged && e.detail > 0) {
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

export function transformTransition(panel: HTMLElement | null) {
  return panel
    ?.getAnimations?.()
    .find(
      (animation) =>
        'transitionProperty' in animation &&
        animation.transitionProperty === 'transform',
    );
}

function removeStyles(elements: Iterable<HTMLElement | null | undefined>) {
  for (const element of elements) {
    element?.style.removeProperty('transition');
    element?.style.removeProperty('transform');
    element?.style.removeProperty('opacity');
  }
}

const translate = (axis: 'x' | 'y', value: string) =>
  axis === 'x' ? `translateX(${value})` : `translateY(${value})`;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** An animation over `distance` that starts at `speed`, in px per ms. */
function releaseEasing(distance: number, speed: number) {
  const duration = Math.round(
    Math.min(
      MAX_DURATION,
      Math.max(MIN_DURATION, (EASE_SLOPE * distance) / speed),
    ),
  );
  // Pick the first control point so the curve starts at that speed.
  const slope = (speed * duration) / distance;
  const x1 = Math.min(0.32, 1 / Math.max(slope, 1e-6));
  const y1 = Math.min(1, slope * x1);
  return {
    duration,
    easing: `${duration}ms cubic-bezier(${round(x1)}, ${round(y1)}, 0, 1)`,
  };
}

/**
 * The size a drag ends in, as an index in `heights`, or -1 to close. A flick
 * goes to the next one that way. A slow drag goes to the nearest one, and
 * closes when it is well below the smallest.
 */
function pickSize(
  visible: number,
  velocity: number,
  distance: number,
  heights: number[],
) {
  if (distance >= MIN_FLICK_DISTANCE && Math.abs(velocity) >= CLOSE_VELOCITY) {
    if (velocity > 0) {
      return heights.filter((height) => height < visible).length - 1;
    }
    const larger = heights.findIndex((height) => height > visible);
    return larger < 0 ? heights.length - 1 : larger;
  }
  if (heights[0] - visible >= CLOSE_DISTANCE && velocity > -RETURN_VELOCITY) {
    return -1;
  }
  const gaps = heights.map((height) => Math.abs(height - visible));
  return gaps.indexOf(Math.min(...gaps));
}

/** From the first sample to `offset`, in px per ms. */
const speedOf = (samples: Gesture['samples'], offset: number, now: number) =>
  samples.length
    ? (offset - samples[0].offset) / Math.max(1, now - samples[0].time)
    : 0;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const round = (value: number) => Math.round(value * 1000) / 1000;

// True when a scroll area between the finger and the element with the
// handlers can scroll for this move. Moving the finger down scrolls up.
function canScroll({ target, root }: Gesture, axis: 'x' | 'y', delta: number) {
  for (
    let element: Element | null = target;
    element;
    element = element === root ? null : element.parentElement
  ) {
    const style = getComputedStyle(element);
    const overflow = axis === 'x' ? style.overflowX : style.overflowY;
    if (overflow !== 'auto' && overflow !== 'scroll') {
      continue;
    }
    const max =
      axis === 'x'
        ? element.scrollWidth - element.clientWidth
        : element.scrollHeight - element.clientHeight;
    // Right to left, scrollLeft is 0 at the start, on the right, and goes
    // down to -max on the left. Read it as 0 on the left, like left to right.
    const position =
      axis === 'y'
        ? element.scrollTop
        : style.direction === 'rtl'
          ? max + element.scrollLeft
          : element.scrollLeft;
    if (delta > 0 ? position > 0 : position < max - 1) {
      return true;
    }
  }
  return false;
}

// The distance a rubber band moves for a distance of the finger. It starts
// at half the speed and never reaches the limit.
const resist = (distance: number) =>
  RUBBER_BAND_LIMIT *
  (1 - 1 / ((RUBBER_BAND_STIFFNESS * distance) / RUBBER_BAND_LIMIT + 1));

const unresist = (offset: number) =>
  (RUBBER_BAND_LIMIT *
    (1 / (1 - Math.min(offset, RUBBER_BAND_LIMIT - 1) / RUBBER_BAND_LIMIT) -
      1)) /
  RUBBER_BAND_STIFFNESS;
