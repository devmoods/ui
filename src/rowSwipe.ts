// The gestures of a ListGroupItem with actions: swipe to show them, and hold
// for the menu. It moves the row with inline styles, so a drag does not
// render.
//
// Only pointer events, and only while a finger is down or a row is open. The
// browser never waits for those before it scrolls. The row has
// `touch-action: pan-y`, so the browser leaves sideways moves to us.

import { focusedElement } from './activeElement';
import { isAtBackEdge } from './backEdge';

// How far the finger must move before we decide between swipe and scroll.
// The same as in touchDrag.ts, which then takes the pressed look away.
const START_DISTANCE = 10;
const HOLD_DELAY = 500; // ms
// Faster than this when let go opens or closes the row, also a short way.
const FLICK_VELOCITY = 0.3; // px per ms
// The speed at release is measured over this last part of the gesture.
const VELOCITY_WINDOW = 100; // ms
const SLIDE = '400ms cubic-bezier(0.32, 0.72, 0, 1)';
// The buttons never take more of the row than this.
const MAX_ACTIONS = 0.8;
// A long swipe is this part of the row, and this much past the buttons.
const FULL_FRACTION = 0.6;
const FULL_DISTANCE = 48;
// A row this far out is always a long swipe, or many buttons block it.
const FULL_LIMIT = 0.9;
// Past the buttons, a row without a long swipe moves at most this far.
const RUBBER_BAND_LIMIT = 60;
const RUBBER_BAND_STIFFNESS = 0.55;
// The browser sends the click from a touch a little after the finger goes up.
const CLICK_AFTER_RELEASE = 1000; // ms
// Frames without a scroll before the scroll to a focused button is over, or
// was not needed. Frames, not time, so a busy page does not end it early.
const FOCUS_SCROLL_FRAMES = 10;

// A drag that starts on these selects text or moves a value.
const NO_SWIPE =
  "input:not([type='checkbox'], [type='radio'], [type='button']), textarea, select, [role='slider'], [contenteditable]:not([contenteditable='false'])";

// These have their own long press and right click.
const CONTROLS =
  "a, button, input, textarea, select, [role='button'], [role='slider'], [contenteditable]:not([contenteditable='false'])";
// The link that covers the row, the row itself, and the button of the menu.
const ROW_CONTROLS =
  '[data-link-overlay], [data-link-overlay-holder], [data-row-actions]';

export interface RowSwipeOptions {
  /** Renders the buttons, before it returns. */
  onShow: () => void;
  /** The row is back in place, so the buttons can go. */
  onHidden: () => void;
  onOpenChange: (open: boolean) => void;
  /** The action that a long swipe runs, if there is one now. */
  fullSwipeId: () => string | null;
  /** Whether a long swipe can still run this action. */
  isFullSwipe: (id: string) => boolean;
  /** The finger went past, or back before (`null`), the point of a long swipe. */
  onFullChange: (id: string | null) => void;
  onFullSwipe: (id: string) => void;
  /** Opens the menu, where the finger or the mouse is. */
  onMenu: (point: { x: number; y: number }, byTouch: boolean) => void;
}

export type RowSwipe = ReturnType<typeof createRowSwipe>;

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
  /** A tap there presses a button. */
  onButtons: boolean;
  /** At the edge of a navigation stack, where a swipe goes back. */
  atBackEdge: boolean;
  /** Where the row was when the drag started. */
  base: number;
  samples: { time: number; offset: number }[];
  holdTimer?: ReturnType<typeof setTimeout>;
  listeners: AbortController;
}

// Only one row in the page is open.
let openRow: { close: () => void } | null = null;

export function closeOpenRow() {
  openRow?.close();
}

/**
 * Moves the row, and then puts back the `translate` that the app has there.
 * The app can set a new value in the meantime, and then that one counts.
 */
function borrowTranslate({ style }: HTMLElement) {
  let own: string | null = null;
  let written = '';

  return {
    set: (value: string) => {
      if (own === null || style.translate !== written) {
        own = style.translate;
      }
      style.translate = value;
      written = style.translate;
    },
    giveBack: () => {
      if (own !== null && style.translate === written) {
        style.translate = own;
      }
      own = null;
    },
  };
}

/** The control in the row that has its own long press and right click. */
export function ownControl(target: Element, row: Element) {
  const control = target.closest(CONTROLS);
  return control &&
    control !== row &&
    row.contains(control) &&
    !control.matches(ROW_CONTROLS)
    ? control
    : null;
}

/**
 * Stops what the browser makes of a touch we used: the click after a swipe or
 * a long press, the mouse events before it, and the long press of Chrome on
 * Android, which would close the menu again. Not a click from the keyboard or
 * a screen reader (detail 0). It ends with the next touch or key.
 */
export function swallowClick(doc: Document) {
  const listeners = new AbortController();
  const options = { capture: true, signal: listeners.signal };
  const win = doc.defaultView!;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    listeners.abort();
  };
  const swallow = (event: MouseEvent) => {
    if (event.detail > 0 || event.type === 'contextmenu') {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  const release = () => {
    clearTimeout(timer);
    timer = setTimeout(stop, CLICK_AFTER_RELEASE);
  };

  win.addEventListener('mousedown', swallow, options);
  win.addEventListener('click', swallow, options);
  win.addEventListener('contextmenu', swallow, options);
  win.addEventListener('pointerdown', stop, options);
  win.addEventListener('keydown', stop, options);
  // A long press can cancel the pointer while the finger is still down, so
  // the end of the touch counts too.
  for (const type of ['pointerup', 'pointercancel', 'touchend'] as const) {
    win.addEventListener(type, release, { ...options, passive: true });
  }
}

/**
 * The finger that opened the menu is still down. What is around the list must
 * not follow it: a sheet or a drawer, which use pointer events, and
 * PullToRefresh and the scroll of the browser, which use touch events. It ends
 * with that touch, or with the next one.
 */
function keepMoves(row: HTMLElement, pointerId: number) {
  const doc = row.ownerDocument;
  const listeners = new AbortController();
  const { signal } = listeners;
  const options = { capture: true, signal };
  const stop = () => listeners.abort();

  doc.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId === pointerId) {
        event.stopPropagation();
      }
    },
    options,
  );
  doc.addEventListener(
    'pointerup',
    (event) => {
      if (event.pointerId === pointerId) {
        stop();
      }
    },
    options,
  );
  // The browser only lets us stop a scroll when something around the row
  // already asked for that when the touch started, like a sheet does.
  row.addEventListener(
    'touchmove',
    (event) => {
      if (event.cancelable) {
        event.preventDefault();
      }
    },
    { passive: false, signal },
  );
  // Not `pointercancel`: a long press can cancel the pointer while the finger
  // is still down.
  row.addEventListener('touchend', stop, { signal });
  row.addEventListener('touchcancel', stop, { signal });
  // In case the end never came, like when the row was removed.
  doc.addEventListener(
    'pointerdown',
    (event) => {
      if (event.isPrimary) {
        stop();
      }
    },
    options,
  );
}

/** `row` moves, and holds the buttons next to its end. */
export function createRowSwipe(row: HTMLElement, options: RowSwipeOptions) {
  const doc = row.ownerDocument;
  let panel: HTMLElement | null = null;
  let panelWidth = 0;
  // The menu can not load, so all the buttons are here, and they scroll.
  let isAllShown = false;
  // How far the row is moved toward the start of the line, also right to left.
  let offset = 0;
  let isOpen = false;
  // The app can have a `translate` of its own on the row.
  let isAtRest = true;
  let restX = 0;
  let restOther = '';
  const translate = borrowTranslate(row);
  // What a long swipe runs when the finger lifts now.
  let fullId: string | null = null;
  // That action went away under the finger. No other one takes its place
  // before the finger has been back.
  let isFullCancelled = false;
  let gesture: Gesture | null = null;
  let whileOpen: AbortController | null = null;
  // A slide that ends after another one started must not clean up.
  let slide = 0;

  // The CSS has the transition, over one that the app has on the row.
  const setSlide = (value: 'on' | 'off' | null) => {
    if (value) {
      row.dataset.rowSlide = value;
    } else {
      delete row.dataset.rowSlide;
    }
  };

  // The way the row opens: -1 is left.
  const direction = () => (getComputedStyle(row).direction === 'rtl' ? 1 : -1);

  const readTranslate = () => {
    const [x, ...other] = (getComputedStyle(row).translate || 'none').split(
      ' ',
    );
    const value = parseFloat(x) || 0;
    return {
      x: x.endsWith('%') ? (value * row.offsetWidth) / 100 : value,
      other: other.join(' '),
    };
  };

  // Before the row moves.
  const leaveRest = () => {
    if (isAtRest) {
      isAtRest = false;
      ({ x: restX, other: restOther } = readTranslate());
    }
  };

  /** How far the row is from its place now, also while it slides. */
  const shift = () => (isAtRest ? 0 : readTranslate().x - restX);

  const place = (next: number) => {
    offset = next;
    translate.set(`${restX + direction() * next}px ${restOther}`.trim());
  };

  const setOpen = (open: boolean) => {
    if (open === isOpen) {
      return;
    }
    isOpen = open;
    whileOpen?.abort();
    whileOpen = null;
    if (open) {
      openRow?.close();
      openRow = self;
      listenWhileOpen();
    } else {
      openRow = null;
    }
    options.onOpenChange(open);
  };

  const setFull = (id: string | null) => {
    if (id !== fullId) {
      fullId = id;
      options.onFullChange(id);
    }
  };

  const clean = () => {
    offset = 0;
    isAtRest = true;
    isAllShown = false;
    translate.giveBack();
    setSlide(null);
    setFull(null);
    options.onHidden();
  };

  // Slides the row to where it rests: open or closed.
  const settle = (open: boolean) => {
    slide += 1;
    const current = slide;
    const reducedMotion = doc.defaultView?.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    setOpen(open);
    setSlide(reducedMotion ? 'off' : 'on');
    place(open ? panelWidth : 0);
    // On the way out the buttons keep their width, or the row would leave a
    // gap after them.
    if (open && panel) {
      panel.style.transition = reducedMotion ? 'none' : `width ${SLIDE}`;
      panel.style.width = `${panelWidth}px`;
    }

    const done = () => {
      if (current !== slide) {
        return;
      }
      if (open) {
        setSlide(null);
      } else {
        clean();
      }
    };
    const animation = row
      .getAnimations?.()
      .find(
        (item) =>
          'transitionProperty' in item &&
          item.transitionProperty === 'translate',
      );
    if (animation) {
      // It is cancelled when the row is hidden.
      void animation.finished.then(done, done);
    } else {
      done();
    }
  };

  const close = () => {
    endGesture();
    if (isOpen || offset > 0) {
      settle(false);
    }
  };

  // A tap elsewhere, a scroll, Escape or a turned phone closes the row.
  function listenWhileOpen() {
    whileOpen = new AbortController();
    const listen = { capture: true, signal: whileOpen.signal };
    // The browser scrolls to a button that gets focus with Tab, when it is
    // behind the edge of the screen. The row must stay open for that scroll,
    // but not for a later one.
    let framesLeft = 0;
    let frame = 0;
    const endFocusScroll = () => {
      framesLeft = 0;
      cancelAnimationFrame(frame);
    };
    const countFrame = () => {
      framesLeft -= 1;
      if (framesLeft > 0) {
        frame = requestAnimationFrame(countFrame);
      }
    };
    const expectFocusScroll = () => {
      endFocusScroll();
      framesLeft = FOCUS_SCROLL_FRAMES;
      frame = requestAnimationFrame(countFrame);
    };
    whileOpen.signal.addEventListener('abort', endFocusScroll);

    doc.addEventListener(
      'pointerdown',
      (event) => {
        endFocusScroll();
        const target = event.composedPath()[0] as Element;
        if (
          panel?.contains(target) ||
          // The gesture tells a tap from a swipe back.
          (row.contains(target) && event.pointerType !== 'mouse')
        ) {
          return;
        }
        close();
        // As in iOS, a tap on the list then only closes the row.
        if (row.parentElement?.contains(target)) {
          swallowClick(doc);
        }
      },
      listen,
    );
    // The content of an open row is outside the list, where focus can not be
    // seen. The buttons keep it open.
    doc.addEventListener(
      'focusin',
      (event) => {
        if (!panel?.contains(event.composedPath()[0] as Element)) {
          close();
        }
      },
      listen,
    );
    doc.addEventListener('wheel', endFocusScroll, { ...listen, passive: true });
    doc.addEventListener(
      'scroll',
      (event) => {
        if (!(event.target as Node).contains(row)) {
          return;
        }
        if (framesLeft > 0 && panel?.contains(focusedElement() ?? null)) {
          // It can be a smooth scroll, with more to come.
          framesLeft = FOCUS_SCROLL_FRAMES;
          return;
        }
        close();
      },
      { ...listen, passive: true },
    );
    doc.defaultView!.addEventListener(
      'keydown',
      (event) => {
        // Other keys can scroll, like Page Down. Shift comes before Shift+Tab.
        if (event.key === 'Tab') {
          expectFocusScroll();
        } else if (event.key !== 'Shift') {
          endFocusScroll();
        }

        if (event.key === 'Escape') {
          // Not also the dialog around the list.
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      },
      listen,
    );
    doc.defaultView!.addEventListener('resize', close, listen);
  }

  function endGesture() {
    clearTimeout(gesture?.holdTimer);
    gesture?.listeners.abort();
    gesture = null;
  }

  /** Reads the width of the buttons, when they show or change. */
  const measure = (element: HTMLElement | null) => {
    panel = element;
    if (fullId !== null && !options.isFullSwipe(fullId)) {
      isFullCancelled = true;
      setFull(null);
    }
    // In a long swipe the other buttons are squeezed.
    if (!panel || fullId !== null) {
      return;
    }
    const { width, transition: panelTransition } = panel.style;
    panel.style.transition = 'none';
    panel.style.width = '';
    const next = fitButtons(panel, row.offsetWidth * MAX_ACTIONS, isAllShown);
    panel.style.width = width || `${next}px`;
    panel.style.transition = panelTransition;

    if (next !== panelWidth) {
      panelWidth = next;
      if (isOpen && !gesture?.dragging) {
        settle(true);
      }
    }
  };

  const startDrag = (current: Gesture, event: PointerEvent) => {
    clearTimeout(current.holdTimer);
    // The row can still be on its way to its place.
    current.base = Math.abs(shift());
    leaveRest();
    current.dragging = true;
    current.startX = event.clientX;
    slide += 1;
    setSlide('off');
    options.onShow();
    if (openRow !== self) {
      openRow?.close();
    }
  };

  const drag = (current: Gesture, event: PointerEvent) => {
    const wanted = Math.max(
      0,
      current.base + (event.clientX - current.startX) * direction(),
    );
    const canFull = options.fullSwipeId() !== null;
    const past = wanted - panelWidth;
    const width = row.offsetWidth;

    place(past > 0 && !canFull ? panelWidth + resist(past) : wanted);
    if (panel) {
      panel.style.transition = 'none';
      panel.style.width = `${Math.max(panelWidth, offset)}px`;
    }
    const isPastFull =
      wanted >=
      Math.min(
        width * FULL_LIMIT,
        Math.max(width * FULL_FRACTION, panelWidth + FULL_DISTANCE),
      );
    if (!isPastFull) {
      isFullCancelled = false;
      setFull(null);
    } else if (fullId === null && !isFullCancelled) {
      setFull(options.fullSwipeId());
    }

    const now = performance.now();
    current.samples.push({ time: now, offset: wanted });
    while (
      current.samples.length > 2 &&
      now - current.samples[0].time > VELOCITY_WINDOW
    ) {
      current.samples.shift();
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    const current = gesture;
    if (!current || event.pointerId !== current.pointerId) {
      return;
    }

    if (!current.dragging) {
      const dx = event.clientX - current.startX;
      const dy = event.clientY - current.startY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < START_DISTANCE) {
        return;
      }
      // Up and down is a scroll. A closed row leaves a swipe back to the
      // navigation stack, and an open one too when it starts at the edge.
      const isKept = (isOpen || offset > 0) && !current.atBackEdge;
      if (Math.abs(dy) >= Math.abs(dx) || (!isKept && dx * direction() < 0)) {
        endGesture();
        return;
      }
      startDrag(current, event);
    }

    // A drawer or a sheet around the list must not follow the finger too.
    event.stopPropagation();
    drag(current, event);
  };

  const onPointerUp = (event: PointerEvent) => {
    const current = gesture;
    if (!current || event.pointerId !== current.pointerId) {
      return;
    }
    endGesture();
    if (!current.dragging) {
      // A tap on an open row only closes it.
      if (isOpen && !current.onButtons) {
        settle(false);
        swallowClick(doc);
      }
      return;
    }

    swallowClick(doc);
    if (fullId !== null) {
      try {
        options.onFullSwipe(fullId);
      } finally {
        settle(false);
      }
      return;
    }
    const velocity = velocityOf(current);
    settle(
      Math.abs(velocity) > FLICK_VELOCITY
        ? velocity > 0
        : offset > panelWidth / 2,
    );
  };

  // The browser took the touch, for example to scroll.
  const onPointerCancel = (event: PointerEvent) => {
    const current = gesture;
    if (!current || event.pointerId !== current.pointerId) {
      return;
    }
    endGesture();
    if (current.dragging) {
      setFull(null);
      settle(isOpen);
    }
  };

  const hold = (point: { x: number; y: number }) => {
    if (gesture) {
      keepMoves(row, gesture.pointerId);
    }
    endGesture();
    options.onMenu(point, true);
    swallowClick(doc);
  };

  /** A finger or a pen landed on the row. */
  const press = (event: PointerEvent) => {
    const target = event.target as Element;
    if (
      !event.isPrimary ||
      event.pointerType === 'mouse' ||
      // There a finger scrolls the buttons.
      (isAllShown && panel?.contains(target)) ||
      (!isOpen && !canSwipeFrom(target, row))
    ) {
      return;
    }
    endGesture();
    isFullCancelled = false;

    const point = { x: event.clientX, y: event.clientY };
    const listeners = new AbortController();
    const listen = { capture: true, signal: listeners.signal };
    const stackView = row.closest('[data-swipe-back]');
    gesture = {
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      dragging: false,
      onButtons: panel?.contains(target) ?? false,
      atBackEdge: stackView !== null && isAtBackEdge(stackView, point.x),
      base: 0,
      samples: [],
      holdTimer:
        isOpen || ownControl(target, row)
          ? undefined
          : setTimeout(() => hold(point), HOLD_DELAY),
      listeners,
    };
    // On the document, after touchDrag.ts and before React.
    doc.addEventListener('pointermove', onPointerMove, listen);
    doc.addEventListener('pointerup', onPointerUp, listen);
    doc.addEventListener('pointercancel', onPointerCancel, listen);
  };

  const self = {
    row,
    press,
    close,
    measure,
    shift,
    /** Shows all the buttons, without a finger. */
    openAll: () => {
      endGesture();
      isAllShown = true;
      leaveRest();
      options.onShow();
      settle(true);
    },
    /** A right click, the menu key, or the browser's own long press. */
    contextMenu: (event: MouseEvent, point: { x: number; y: number }) => {
      // Chrome sends a PointerEvent, others a MouseEvent.
      const byTouch =
        gesture !== null || (event as PointerEvent).pointerType === 'touch';
      if (gesture?.dragging) {
        return;
      }
      if (gesture) {
        keepMoves(row, gesture.pointerId);
      }
      endGesture();
      options.onMenu(point, byTouch);
      if (byTouch) {
        swallowClick(doc);
      }
    },
    /** At once, when the row goes away or has no more actions. */
    reset: () => {
      endGesture();
      slide += 1;
      setOpen(false);
      clean();
    },
  };
  return self;
}

/**
 * Hides the buttons that have no room, and shows the first one, which opens
 * the menu with all of them. With `all` they scroll instead. Gives the width
 * of the buttons.
 */
function fitButtons(panel: HTMLElement, max: number, all: boolean) {
  const [more, ...buttons] = Array.from(panel.children) as HTMLElement[];
  // It is rounded, and a part of a pixel too little cuts a label.
  const width = () => panel.offsetWidth + 1;

  more.hidden = true;
  for (const button of buttons) {
    button.hidden = false;
  }
  panel.toggleAttribute('data-all', all);
  // Without a layout, like in the tests of an app, all of them show.
  if (max === 0 || all || width() <= max) {
    return max === 0 ? width() : Math.min(width(), max);
  }

  more.hidden = false;
  const widths = new Map(buttons.map((button) => [button, button.offsetWidth]));
  let room = max - more.offsetWidth - 1;
  // First the one of a long swipe, then from the edge.
  const isFull = (item: HTMLElement) => item.hasAttribute('data-full-swipe');

  for (const button of [
    ...buttons.filter(isFull),
    ...buttons.filter((item) => !isFull(item)).reverse(),
  ]) {
    room -= widths.get(button)!;
    button.hidden = room < 0;
  }
  return Math.min(width(), max);
}

// Not a text field or a slider, nor a part that scrolls sideways itself.
function canSwipeFrom(target: Element, row: Element) {
  const field = target.closest(NO_SWIPE);
  if (field && row.contains(field)) {
    return false;
  }
  for (
    let element: Element | null = target;
    element && element !== row;
    element = element.parentElement
  ) {
    if (
      element.scrollWidth > element.clientWidth &&
      /auto|scroll/.test(getComputedStyle(element).overflowX)
    ) {
      return false;
    }
  }
  return true;
}

// In px per ms. Zero when the finger was still before it was let go.
function velocityOf({ samples }: Gesture) {
  const now = performance.now();
  const recent = samples.filter(({ time }) => now - time <= VELOCITY_WINDOW);
  if (recent.length < 2) {
    return 0;
  }
  const first = recent[0];
  const last = recent[recent.length - 1];
  return (last.offset - first.offset) / Math.max(1, last.time - first.time);
}

// It starts at about half the speed and never reaches the limit.
const resist = (distance: number) =>
  RUBBER_BAND_LIMIT *
  (1 - 1 / ((RUBBER_BAND_STIFFNESS * distance) / RUBBER_BAND_LIMIT + 1));
