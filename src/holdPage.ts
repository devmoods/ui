import { FIELD, getVisibleArea } from './keyboard';

// A finger that is still for this long in a field moves the cursor, in ms.
const LONG_PRESS = 300;
// A first move shorter than this does not tell where the finger goes, in px.
const SMALL_MOVE = 3;
// A finger can roll this far the wrong way as it lands, in px.
const ROLL = 1;
// Where the swipe back of Safari starts, from the sides of the screen, in px.
const EDGE = 20;

/**
 * For an element that stays over the on-screen keyboard. The page under it is as
 * tall as before, so iOS lets a finger move it by the height of the keyboard.
 * The element is put back after each move, but the user sees it shake, and iOS
 * leaves the cursor of the field behind. So stop a drag that moves the page or
 * makes it bounce, and not one that scrolls something in the element.
 *
 * Only while the keyboard is open, as the browser waits for the page before it
 * scrolls when there is such a listener.
 */
export function holdPage(element: HTMLElement) {
  const win = element.ownerDocument.defaultView ?? window;
  let start: { id: number; x: number; y: number; time: number } | null = null;
  // Decided by the first move, as the browser does. WebKit then lets the page
  // move for the rest of the drag, also when we stop a later move.
  let holds: boolean | null = null;

  const onTouchStart = (event: TouchEvent) => {
    const [touch] = event.changedTouches;
    start = {
      id: touch.identifier,
      x: touch.clientX,
      y: touch.clientY,
      time: event.timeStamp,
    };
    holds = null;
  };

  const onTouchMove = (event: TouchEvent) => {
    // More fingers can zoom. Checked here, as the start of a finger outside of
    // the element is not heard.
    if (event.touches.length > 1) {
      start = null;
    }

    const [touch] = event.changedTouches;
    if (!start || !event.cancelable || touch.identifier !== start.id) {
      return;
    }

    if (holds === null) {
      const x = touch.clientX - start.x;
      const y = touch.clientY - start.y;

      // Through web components too.
      const path = event.composedPath();
      const inside = path
        .slice(0, path.indexOf(element) + 1)
        .filter((node): node is Element => (node as Node).nodeType === 1);
      const movesCursor =
        event.timeStamp - start.time > LONG_PRESS &&
        inside.some((node) => node.matches(`${FIELD}:focus`));

      // In WebKit the first move can be less than 1px, or nothing. A drag down
      // often starts a bit to the side.
      const isUpOrDown =
        Math.abs(y) > Math.abs(x) ||
        (Math.hypot(x, y) < SMALL_MOVE &&
          Math.min(start.x, win.innerWidth - start.x) > EDGE &&
          !inside.some(takesSideways));

      // Stopping a finger that rolls down and then goes up would lock a list at
      // its top for the whole drag.
      const directions = Math.abs(y) < ROLL ? [1, -1] : [y];
      const canScroll = inside.some((node, index) =>
        directions.some((to) => scrolls(node, to, inside.slice(index))),
      );

      holds =
        isUpOrDown &&
        !movesCursor &&
        // With pinch zoom the user moves around on the page.
        getVisibleArea(win) !== null &&
        !isClosed(inside[0]) &&
        !canScroll;
    }

    if (holds) {
      event.preventDefault();
    }
  };

  element.addEventListener('touchstart', onTouchStart, { passive: true });
  element.addEventListener('touchmove', onTouchMove, { passive: false });

  return () => {
    element.removeEventListener('touchstart', onTouchStart);
    element.removeEventListener('touchmove', onTouchMove);
  };
}

/** True for a web component that does not show what is inside it. */
const isClosed = (target: Element) =>
  target.localName.includes('-') && target.shadowRoot === null;

/** True when a drag to the side moves something in `element`. */
const takesSideways = (element: Element) =>
  element.matches('input[type="range"], video, audio') ||
  (element.scrollWidth - element.clientWidth >= 1 &&
    (element.matches(FIELD) ||
      /auto|scroll/.test(getComputedStyle(element).overflowX)));

/**
 * True when the browser scrolls `element`, and not the page. False at its end,
 * also with `overscroll-behavior: contain`, as we can not count on that in iOS
 * with the keyboard open. The element then does not bounce.
 *
 * `path` is the element and those around it, up to the one given to `holdPage`.
 */
function scrolls(element: Element, distance: number, path: Element[]) {
  const max = element.scrollHeight - element.clientHeight;
  if (max < 1) {
    return false;
  }

  const style = getComputedStyle(element);
  if (!/auto|scroll/.test(style.overflowY)) {
    return false;
  }
  if (
    // WebKit then starts in the middle or at the end, and other browsers do not.
    /end|center/.test(`${style.justifyContent} ${style.alignContent}`) ||
    path.some(isTurned)
  ) {
    return true;
  }

  // A chat can start at its end. `scrollTop` is 0 there, and goes down to -max
  // at the top.
  const { scrollTop } = element;
  const above = startsAtEnd(style) ? max + scrollTop : scrollTop;
  return distance > 0 ? above >= 1 : max - above > 1;
}

const startsAtEnd = ({
  display,
  flexDirection,
  flexWrap,
}: CSSStyleDeclaration) =>
  display.includes('flex') &&
  (flexDirection === 'column-reverse' ||
    (flexDirection.startsWith('row') && flexWrap === 'wrap-reverse'));

/**
 * A list can also be turned with a transform, and then we do not know which way
 * a finger scrolls it. One that only moves it does not count.
 */
function isTurned(element: Element) {
  const { transform, scale, rotate } = getComputedStyle(element);
  return (
    !/^(none|matrix\(1, 0, 0, 1,.*)?$/.test(transform) ||
    [scale, rotate].some((value) => value && value !== 'none')
  );
}
