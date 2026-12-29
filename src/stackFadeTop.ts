import { isIosHomeScreen } from './isIosHomeScreen';
import { getWindowTop } from './keyboard';

/**
 * Marks a view of MobileNavigationStack that is right under the status bar of
 * an iPhone or iPad, in an app on the home screen that does not reach up
 * there. iOS fills that area with one color, and nothing on the page can move
 * or dim it. So the dim and the shadow of the views have to fade in from the
 * top, or they end in a hard edge there.
 *
 * The phone can turn and the stack can get another place, so call it before
 * each move.
 */
export function updateFadeTop(view: HTMLElement) {
  view.toggleAttribute('data-fade-top', isUnderStatusBar(view));
}

function isUnderStatusBar(view: HTMLElement) {
  if (!isIosHomeScreen()) {
    return false;
  }

  // A frame has a size of its own, so it can not know. The app can also render
  // into a frame from the outside.
  if (window.parent !== window || view.ownerDocument !== document) {
    return false;
  }

  // Then the page fills the screen, and only its content keeps away from the
  // status bar. The size of the window can be wrong there. The CSS has the
  // number, as a new element to measure with can make iOS pick a new color.
  const safeTop = getComputedStyle(view).getPropertyValue(
    '--MobileNavigationStack-safeTop',
  );
  if (parseFloat(safeTop) > 0) {
    return false;
  }

  // The keyboard can make `innerHeight` lower (see keyboard.ts). In iOS
  // `outerHeight` is the whole web view, also under the keyboard.
  const { innerWidth, innerHeight, outerHeight, screen } = window;
  const height = Math.max(innerHeight, outerHeight);

  // iOS gives the size of the upright screen, also when it is on its side.
  // An iPhone on its side has no status bar, and the page fills the screen.
  const screenHeight =
    innerWidth > height
      ? Math.min(screen.width, screen.height)
      : Math.max(screen.width, screen.height);
  if (height >= screenHeight) {
    return false;
  }

  // The on-screen keyboard can move what shows of the page. In iOS a rect then
  // does not count from the window, as `offsetTop` does (see keyboard.ts).
  const top = view.getBoundingClientRect().top - getWindowTop(window);
  return Math.abs(top - (window.visualViewport?.offsetTop ?? 0)) < 1;
}
