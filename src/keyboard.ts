// The on-screen keyboard, from the visual viewport. iOS puts the keyboard over
// the page. It makes the visual viewport lower, and can also move it down the
// page. Measured in a web view on an iPhone with iOS 27, 874px high and with a
// keyboard of 396px:
// - `offsetTop` is 396, and what has `position: fixed` stays with the page.
// - `getBoundingClientRect()` and `scrollY` count from what the user sees, and
//   not from the window as in the standard. The top of an element at the top of
//   the window is at -396. See `windowTop`.
// - `innerHeight` is 478. It ends where the document ends.
// - `interactive-widget=resizes-content` in the viewport tag did nothing. In
//   WebKit from 7626 it makes the page itself lower, and `innerHeight` with it.
// - The page can move in the same frame as the keyboard opens, or in the next.

import { isWebKit } from './safariBars';

// Less than this at the bottom is a scrollbar.
const MIN_COVERED = 20;
// Less than this is the bar iOS shows over a hardware keyboard.
const MIN_KEYBOARD = 120;

export const FIELD = ':is(input, textarea, select, [contenteditable])';

// Can be written in. Not a checkbox or a select, and not a date, which has a
// picker and no keyboard.
const OPENS_KEYBOARD =
  ':read-write:not([type*="date"], [type="month"], [type="week"], [type="time"])';

/** On a navigation stack that has made room for the keyboard. */
export const OVER_KEYBOARD = 'data-over-keyboard';

/** All from the top of the window, like `top` with `position: fixed`. */
export interface VisibleArea {
  /** More than 0 when the browser has moved the page. */
  top: number;
  height: number;
  /**
   * Where the window ends for the page, like for `bottom: 0` with
   * `position: fixed`. Lower with the keyboard when that makes the page lower.
   */
  windowHeight: number;
  /**
   * Where the top of the window is for `getBoundingClientRect()`. Take it away
   * from a rect before you compare that with the rest here.
   */
  windowTop: number;
  /**
   * How much lower than the whole window it is. 0 without a keyboard. The page
   * can have made room for it already, so use `windowHeight` for a place.
   */
  covered: number;
  /** A keyboard, and not only the bar over a hardware keyboard. */
  isKeyboard: boolean;
}

/**
 * The part of the window the user sees. Null when it can not be measured
 * now, and the last measure still counts: pinch zoom also makes the visual
 * viewport smaller, and a web view that is being shown can say its height is 0.
 */
export function getVisibleArea(win: Window): VisibleArea | null {
  const viewport = win.visualViewport;
  if (!viewport || viewport.scale !== 1 || viewport.height <= 0) {
    return null;
  }

  const top = Math.max(0, viewport.offsetTop);
  const windowHeight = getWindowHeight(win, top);
  const fullHeight = getFullHeight(win, windowHeight);
  const covered = Math.round(fullHeight - viewport.height);
  return {
    top,
    height: viewport.height,
    windowHeight,
    windowTop: getWindowTop(win),
    covered: covered > MIN_COVERED ? covered : 0,
    isKeyboard: covered > MIN_KEYBOARD,
  };
}

/**
 * Where the top of the window is for `getBoundingClientRect()`. 0 in the
 * standard, and less in WebKit when iOS has moved the page.
 */
export function getWindowTop(win: Window) {
  const viewport = win.visualViewport;
  if (!viewport) {
    return 0;
  }

  // Where the window and the rects start on the page. `scrollY` can be rounded,
  // when the others are not. Also 0 with no `pageTop`, as in a test of an app.
  const top = viewport.pageTop - viewport.offsetTop - win.scrollY;
  return Math.abs(top) >= 1 ? top : 0;
}

function getWindowHeight(win: Window, top: number) {
  if (top === 0) {
    return win.innerHeight;
  }

  // The same with and without a doctype. It leaves out scrollbars, and the
  // room Safari gets when its bars are small, so it only adds what is lost
  // when the page has moved. `innerHeight` is rounded and `top` is not.
  const { scrollingElement, documentElement } = win.document;
  const { clientHeight } = scrollingElement ?? documentElement;
  return Math.max(
    win.innerHeight,
    Math.min(Math.ceil(win.innerHeight + top), clientHeight),
  );
}

interface KnownHeights {
  /** The last height without a keyboard, for each size of the web view. */
  heights: Map<string, number>;
  size: string;
  /** The lowest since it got this size. */
  lowest: number;
  /** What the bars of the browser took the last time it was measured. */
  bars: number;
  /** The keyboard has made the page lower. */
  isLower: boolean;
}

const known = new WeakMap<Window, KnownHeights>();

/** The height without a keyboard, also when that makes the page lower. */
function getFullHeight(win: Window, windowHeight: number) {
  // On a computer the developer tools can take as much as a keyboard.
  if (!(win.navigator.maxTouchPoints > 0)) {
    return windowHeight;
  }

  // In iOS `outerHeight` is the height of the whole web view, also under the
  // keyboard. It changes when the phone is turned.
  const size = `${win.innerWidth} ${win.outerHeight}`;
  let state = known.get(win);
  if (!state) {
    state = {
      heights: new Map(),
      size: '',
      lowest: 0,
      bars: 0,
      isLower: false,
    };
    known.set(win, state);
  }
  if (state.size !== size) {
    state.size = size;
    state.lowest = windowHeight;
  }
  state.lowest = Math.min(state.lowest, windowHeight);

  // Turned to a new size with the keyboard open, it is only a guess.
  const inField = isInField(win.document);
  const measured = state.heights.get(size);
  const isGuess = measured === undefined && state.isLower;
  const full =
    measured ?? (isGuess ? win.outerHeight - state.bars : windowHeight);

  // The bars of a browser take less than a keyboard. A guess can be more
  // wrong than that, so then the page getting taller tells that it closed.
  const isClosed =
    full - windowHeight <= MIN_KEYBOARD ||
    (isGuess && !inField && windowHeight - state.lowest > MIN_KEYBOARD);
  if (!isClosed) {
    // It stays open until the height is back, as focus leaves the field
    // before the keyboard is gone.
    state.isLower ||= inField;
    return state.isLower ? full : windowHeight;
  }

  // With focus in a field it can be on its way up, so do not go lower. And
  // while the phone turns, the height can still be the one from before.
  if (!isGuess || !inField) {
    const height = inField ? Math.max(full, windowHeight) : windowHeight;
    state.heights.set(size, height);
    state.bars = win.outerHeight - height;
    state.isLower = false;
  }
  return windowHeight;
}

function isInField({ activeElement }: Document) {
  let element = activeElement;

  while (element?.shadowRoot?.activeElement) {
    element = element.shadowRoot.activeElement;
  }
  return element?.matches(FIELD) ?? false;
}

/**
 * For an element that makes room for the keyboard itself. iOS also moves the
 * whole page, to put a field that gets focus in the middle of what is left. The
 * page then jumps before we can take the element back, both when the keyboard
 * opens and when it closes. iOS does not do that for a focus with
 * `preventScroll`.
 *
 * So ask for it when WebKit has given the focus. `focus()` on a field that has
 * focus already moves nothing, gives no event and leaves the cursor, but WebKit
 * tells iOS about it. It must be in the same task as the focus, or iOS does not
 * open the keyboard.
 */
export function keepPageStill(element: HTMLElement) {
  const { ownerDocument: doc } = element;
  const win = doc.defaultView;
  // In an iframe we can not see the keyboard, so iOS must show the field.
  if (win?.parent !== win || !(navigator.maxTouchPoints > 0) || !isWebKit()) {
    return () => {};
  }

  const keepStill = (target: EventTarget | null) => {
    // Not `target`, as a listener of the app can have moved the focus. In a
    // shadow root it is the host. iOS must show the field then, as we do not.
    const field = doc.activeElement as HTMLElement | null;
    if (
      field?.matches(OPENS_KEYBOARD) &&
      field.contains(target as Node | null) &&
      element.contains(field) &&
      // With pinch zoom only iOS can show the field.
      win?.visualViewport?.scale === 1
    ) {
      field.focus({ preventScroll: true });
    }
  };

  const onEvent = (event: Event) => keepStill(event.target);

  // iOS uses the last focus in a frame. In a tap, WebKit puts the cursor in the
  // field after `focusin`, and that is one more focus. `mouseup` is after that.
  // Before WebKit 7625 iOS uses the first, and only `focus` is early enough.
  const events = ['focus', 'focusin', 'mouseup'];
  events.forEach((name) => element.addEventListener(name, onEvent, true));

  // A click handler of the app can give the field focus again. This is after it.
  win?.addEventListener('click', onEvent);

  // With `autoFocus` it has focus before we listen.
  keepStill(doc.activeElement);

  return () => {
    events.forEach((name) => element.removeEventListener(name, onEvent, true));
    win?.removeEventListener('click', onEvent);
  };
}

export function watchVisibleArea(win: Window, onChange: () => void) {
  const viewport = win.visualViewport;
  viewport?.addEventListener('resize', onChange);
  viewport?.addEventListener('scroll', onChange);
  win.addEventListener('resize', onChange);
  // The keyboard can close while the page is hidden, with no event for it.
  win.document.addEventListener('visibilitychange', onChange);
  // A page that is lower is only a keyboard with focus in a field. In the
  // capture phase, as the app can stop the event.
  win.document.addEventListener('focusin', onChange, true);

  return () => {
    viewport?.removeEventListener('resize', onChange);
    viewport?.removeEventListener('scroll', onChange);
    win.removeEventListener('resize', onChange);
    win.document.removeEventListener('visibilitychange', onChange);
    win.document.removeEventListener('focusin', onChange, true);
  };
}
