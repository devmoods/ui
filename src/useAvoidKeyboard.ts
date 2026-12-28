import { type RefObject, useRef } from 'react';

import {
  FIELD,
  getVisibleArea,
  keepPageStill,
  OVER_KEYBOARD,
  watchVisibleArea,
} from './keyboard';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// Room for the focus ring under a field, in px.
const FOCUS_RING = 4;
// A finger that is still for this long in a field moves the cursor, in ms.
const LONG_PRESS = 300;

/**
 * Keeps the stack inside the part of the window over the on-screen keyboard,
 * also when the browser has moved the page. Only sets an attribute and CSS
 * variables, for MobileNavigationStack.module.scss, so the app's own height
 * comes back when the keyboard closes.
 */
export function useAvoidKeyboard(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  const fitted = useRef<{ element: HTMLElement; stop: () => void } | null>(
    null,
  );

  // After each render, as another `as` gives another element.
  useSafeLayoutEffect(() => {
    const element = enabled ? ref.current : null;
    if (element !== (fitted.current?.element ?? null)) {
      fitted.current?.stop();
      fitted.current = element && { element, stop: fitOverKeyboard(element) };
    }
  });

  useSafeLayoutEffect(
    () => () => {
      fitted.current?.stop();
      fitted.current = null;
    },
    [],
  );
}

function fitOverKeyboard(element: HTMLElement) {
  const win = element.ownerDocument.defaultView ?? window;

  // Set while it is fitted. The height it has without a keyboard, in a window
  // of this size.
  let own: { height: number; winWidth: number; winHeight: number } | null =
    null;
  // All places here are from the top of the window, like in `VisibleArea`.
  // How far it is from the place it has without a keyboard.
  let moved = 0;
  // The part of that we did. A stack that is held at the bottom also moves
  // down when it gets lower.
  let shift = 0;
  // What the user saw the last time.
  let seen = { height: Infinity, covered: 0 };
  let releasePage: (() => void) | null = null;

  const clear = () => {
    releasePage?.();
    releasePage = null;
    element.removeAttribute(OVER_KEYBOARD);
    element.style.removeProperty('--stack-height');
    element.style.removeProperty('--stack-shift');
    own = null;
    moved = 0;
    shift = 0;
    seen = { height: Infinity, covered: 0 };
  };

  const fit = () => {
    const area = getVisibleArea(win);
    if (!area) {
      return;
    }
    if (!area.covered) {
      clear();
      return;
    }

    // Measure again only when the window has another size, and not when iOS
    // moves the page. Going back to the full height would move what is
    // scrolled to the end.
    const { innerWidth: winWidth } = win;
    const { windowHeight: winHeight } = area;
    if (own?.winWidth !== winWidth || own.winHeight !== winHeight) {
      // A turned phone lays out the page again, so show the field again. The
      // bars of the browser only change the height.
      const last = own?.winWidth === winWidth ? seen : null;
      clear();
      seen = last ?? seen;
      own = {
        height: element.getBoundingClientRect().height,
        winWidth,
        winHeight,
      };
    }

    const getTop = () => element.getBoundingClientRect().top - area.windowTop;
    const ownTop = getTop() - moved;
    const start = Math.max(ownTop, area.top);
    const end = Math.min(ownTop + own.height, area.top + area.height);
    const height = end - start;
    // Not shown, or all of it is under the keyboard.
    if (height <= 0) {
      clear();
      return;
    }

    // A bounce of the page moves the end of the stack under the keyboard. So go
    // the other way, and keep the height. Not under a header of the app, as the
    // stack would then cover that.
    const top = ownTop < 1 ? start + area.bounce : start;

    element.style.setProperty('--stack-height', `${height}px`);
    element.style.setProperty('--stack-shift', `${shift}px`);
    element.setAttribute(OVER_KEYBOARD, '');
    shift += top - getTop();
    element.style.setProperty('--stack-shift', `${shift}px`);
    moved = top - ownTop;
    releasePage ??= holdPage(element);

    // The browser scrolled to the field before the stack got lower. Not when
    // the page is only moved, or the bars of the browser take some of the
    // height, as the user can have scrolled away from it.
    const keyboardGrows =
      area.height < seen.height && area.covered > seen.covered;
    seen = area;
    if (keyboardGrows) {
      const field = element.querySelector<HTMLElement>(`${FIELD}:focus`);
      if (field) {
        revealField(field, top + height + area.windowTop);
      }
    }
  };

  // Like the arrows over the keyboard, that go to the next field.
  const onFocusIn = (event: FocusEvent) => {
    // The field itself, also when the stack is in a web component.
    const field = event.composedPath()[0] as HTMLElement;
    if (own && element.contains(field) && field.matches(FIELD)) {
      revealField(field, element.getBoundingClientRect().bottom);
    }
  };

  fit();
  // Before `fit` hears about the same focus, as that also shows the field when
  // it finds a keyboard then.
  const doc = element.ownerDocument;
  doc.addEventListener('focusin', onFocusIn, true);
  const stop = watchVisibleArea(win, fit);
  const letPageMove = keepPageStill(element);
  return () => {
    stop();
    letPageMove();
    doc.removeEventListener('focusin', onFocusIn, true);
    clear();
  };
}

/**
 * The page under the stack is as tall as before, so iOS lets a finger move it
 * by the height of the keyboard. The stack is put back after each move, but
 * the user sees it shake, and the empty page around it. So stop a drag that
 * moves the page or makes it bounce, and not one that scrolls something in the
 * stack.
 */
function holdPage(element: HTMLElement) {
  const win = element.ownerDocument.defaultView ?? window;
  let start: { id: number; x: number; y: number; time: number } | null = null;
  // Decided by the first move, as the browser does.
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
    // the stack is not heard.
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
      if (x === 0 && y === 0) {
        return;
      }

      // Through web components too.
      const path = event.composedPath();
      const inside = path
        .slice(0, path.indexOf(element) + 1)
        .filter((node): node is Element => (node as Node).nodeType === 1);
      const movesCursor =
        event.timeStamp - start.time > LONG_PRESS &&
        inside.some((node) => node.matches(`${FIELD}:focus`));
      holds =
        Math.abs(y) > Math.abs(x) &&
        !movesCursor &&
        // With pinch zoom the user moves around on the page.
        getVisibleArea(win) !== null &&
        !isClosed(inside[0]) &&
        !inside.some((node, index) => scrolls(node, y, inside.slice(index)));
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

/**
 * True when the browser scrolls `element`, or lets it bounce, and not the page.
 * `path` is the element and those around it, up to the stack.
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
  if (/contain|none/.test(style.overscrollBehaviorY) || path.some(isTurned)) {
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

/** Scrolls to the field. `end` is where the stack ends, for a rect. */
function revealField(field: HTMLElement, end: number) {
  const scroll = () =>
    field.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  scroll();

  // The browser only knows the edge of the scroll area. A sticky bar at the
  // bottom can be over the field there.
  const { left, width, bottom } = field.getBoundingClientRect();
  const bar = getBarOver(field, left + width / 2, bottom - 1);
  if (bar) {
    const { scrollMarginBottom } = field.style;
    // The browser counts from the edge, and not from where the field is.
    const reserved = end - bar.getBoundingClientRect().top + FOCUS_RING;
    field.style.scrollMarginBottom = `${reserved}px`;
    scroll();
    field.style.scrollMarginBottom = scrollMarginBottom;
  }
}

function getBarOver(field: HTMLElement, x: number, y: number) {
  let element = field.ownerDocument.elementFromPoint(x, y);
  while (element && !element.contains(field) && !field.contains(element)) {
    if (/sticky|fixed/.test(getComputedStyle(element).position)) {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}
