// The on-screen keyboard, from the visual viewport. iOS puts the keyboard over
// the page. It makes the visual viewport lower, and can also move it down the
// page. `innerHeight` is not the height of the page then:
// - It ends where the document ends. When iOS has moved the page up by all of
//   the keyboard, it is as low as the visual viewport.
// - With `interactive-widget=resizes-content` in the viewport tag, newer
//   versions of iOS make the page itself lower, and `innerHeight` with it.

// Less than this at the bottom is a scrollbar.
const MIN_COVERED = 20;
// Less than this is the bar iOS shows over a hardware keyboard.
const MIN_KEYBOARD = 120;

export const FIELD = ':is(input, textarea, select, [contenteditable])';

/** On a navigation stack that has made room for the keyboard. */
export const OVER_KEYBOARD = 'data-over-keyboard';

export interface VisibleArea {
  /** From the top of the window, when the browser has moved the page. */
  top: number;
  height: number;
  /**
   * Where the window ends for the page, like for `bottom: 0` with
   * `position: fixed`. Lower with the keyboard when that makes the page lower.
   */
  windowHeight: number;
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
    covered: covered > MIN_COVERED ? covered : 0,
    isKeyboard: covered > MIN_KEYBOARD,
  };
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

// The tallest each window has been, at its size now.
const tallest = new WeakMap<
  Window,
  { width: number; outerHeight: number; height: number }
>();

/** The height without a keyboard, also when that makes the page lower. */
function getFullHeight(win: Window, windowHeight: number) {
  // In iOS `outerHeight` is the height of the whole web view, also under the
  // keyboard. It changes when the phone is turned.
  const { innerWidth: width, outerHeight } = win;
  let last = tallest.get(win);
  if (last?.width !== width || last.outerHeight !== outerHeight) {
    // Without bars the page fills the web view, so the full height is known
    // also when the phone is turned with the keyboard open.
    const isFilled = last !== undefined && last.height === last.outerHeight;
    last = { width, outerHeight, height: isFilled ? outerHeight : 0 };
    tallest.set(win, last);
  }
  last.height = Math.max(last.height, windowHeight);

  // The bars of a browser take less than a keyboard. The developer tools can
  // take more, but not on a phone.
  return last.height - windowHeight > MIN_KEYBOARD &&
    win.navigator.maxTouchPoints > 0 &&
    isInField(win.document)
    ? last.height
    : windowHeight;
}

function isInField({ activeElement }: Document) {
  let element = activeElement;
  while (element?.shadowRoot?.activeElement) {
    element = element.shadowRoot.activeElement;
  }
  return element?.matches(FIELD) ?? false;
}

export function watchVisibleArea(win: Window, onChange: () => void) {
  const viewport = win.visualViewport;
  viewport?.addEventListener('resize', onChange);
  viewport?.addEventListener('scroll', onChange);
  win.addEventListener('resize', onChange);
  // The keyboard can close while the page is hidden, with no event for it.
  win.document.addEventListener('visibilitychange', onChange);

  return () => {
    viewport?.removeEventListener('resize', onChange);
    viewport?.removeEventListener('scroll', onChange);
    win.removeEventListener('resize', onChange);
    win.document.removeEventListener('visibilitychange', onChange);
  };
}
