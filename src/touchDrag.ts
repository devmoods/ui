// iOS Safari keeps `:active` on what a finger pressed, also when the touch
// becomes a scroll or a swipe, so it would look pressed all the way. This is
// on it from when the touch becomes one to the next touch or key press, and
// it does not look pressed then. See _press.scss.
//
// Only on what was pressed, not on the page: the browser would then look
// through all of a big page at the start of each scroll.
export const DRAGGED = 'data-dmk-dragged';

// What has a pressed look in the components.
const PRESSABLE =
  'a, button, label, select, [role="button"], [role="option"], [role^="menuitem"]';

// As far as a finger moves before useSwipeToClose takes it as a swipe.
const START_DISTANCE = 10;

interface Press {
  pointerId: number;
  x: number;
  y: number;
  /** Read when the finger lands. A swipe can capture the later events. */
  path: EventTarget[];
}

// Null when the touch is a drag, and for a mouse.
let press: Press | null = null;
let dragged: Element[] = [];
// An app can have more than one ThemeProvider. They share the listeners.
let watchers = 0;
let controller: AbortController | null = null;

function clearDragged() {
  for (const element of dragged) {
    element.removeAttribute(DRAGGED);
  }
  dragged = [];
}

function onPointerDown(e: PointerEvent) {
  // A second finger does not end the drag of the first.
  if (!e.isPrimary) {
    return;
  }

  clearDragged();
  // A mouse does not scroll by dragging.
  press =
    e.pointerType === 'mouse'
      ? null
      : {
          pointerId: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          path: e.composedPath(),
        };
}

function onDrag(e: PointerEvent) {
  if (!press || e.pointerId !== press.pointerId) {
    return;
  }

  for (const target of press.path) {
    // The path ends with the document and the window.
    if (!('matches' in target)) {
      continue;
    }
    const element = target as Element;
    if (element.matches(PRESSABLE)) {
      dragged.push(element);
      // A label presses its field too, also one that is not in it.
      const { control } = element as HTMLLabelElement;
      if (control) {
        dragged.push(control);
      }
    }
  }
  press = null;

  for (const element of dragged) {
    element.setAttribute(DRAGGED, '');
  }
}

// The page or a panel follows the finger, like in useSwipeToClose. The
// browser does not cancel that touch.
function onPointerMove(e: PointerEvent) {
  if (
    press &&
    (Math.abs(e.clientX - press.x) >= START_DISTANCE ||
      Math.abs(e.clientY - press.y) >= START_DISTANCE)
  ) {
    onDrag(e);
  }
}

/** Marks what a finger drags. Returns a function that stops it. */
export function watchTouchDrags() {
  watchers += 1;
  if (watchers === 1) {
    controller = new AbortController();
    // In the capture phase, so no handler in the page can stop them.
    const options = { capture: true, signal: controller.signal };

    document.addEventListener('pointerdown', onPointerDown, options);
    document.addEventListener('pointermove', onPointerMove, options);
    // The browser took the touch to scroll.
    document.addEventListener('pointercancel', onDrag, options);
    // Space on a button shows as pressed after a drag too.
    document.addEventListener('keydown', clearDragged, options);
  }

  return () => {
    watchers -= 1;
    if (watchers === 0) {
      controller?.abort();
      press = null;
      clearDragged();
    }
  };
}
