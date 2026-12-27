// The on-screen keyboard, from the visual viewport. iOS does not resize the
// page when the keyboard opens. It makes the visual viewport lower, and can
// also move it down the page.

// Less than this at the bottom is a scrollbar.
const MIN_COVERED = 20;
// Less than this is the bar iOS shows over a hardware keyboard.
const MIN_KEYBOARD = 120;

/** On a navigation stack that has made room for the keyboard. */
export const OVER_KEYBOARD = 'data-over-keyboard';

export interface VisibleArea {
  /** From the top of the window, when the browser has moved the page. */
  top: number;
  height: number;
  /** How much of the window is covered at the bottom. 0 without a keyboard. */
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

  const covered = Math.round(win.innerHeight - viewport.height);
  return {
    top: Math.max(0, viewport.offsetTop),
    height: viewport.height,
    covered: covered > MIN_COVERED ? covered : 0,
    isKeyboard: covered > MIN_KEYBOARD,
  };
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
