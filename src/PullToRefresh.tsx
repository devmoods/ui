import styles from './PullToRefresh.module.scss';

import { type ReactNode, useEffect, useRef, useState } from 'react';

import { isPromiseLike } from './isPromiseLike';
import { cx, useForkedRef, withAs } from './utils';

// How far the finger must move before we decide between pull and scroll.
const START_DISTANCE = 10;
// Let go after pulling this far to refresh.
const PULL_DISTANCE = 90;
// The spinner shows at least this long, so a fast refresh does not flash.
const MIN_SPIN_TIME = 500;

export interface PullToRefreshProps {
  /**
   * Called when the user pulls down far enough and lets go. Return a
   * promise to keep the spinner until it settles.
   */
  onRefresh: () => unknown;
  /**
   * Shows the spinner while `true`, for example while a query loads. Leave
   * it out to show it while the promise from `onRefresh` runs.
   */
  refreshing?: boolean;
  /** Turns off pulling. */
  disabled?: boolean;
  children?: ReactNode;
}

interface Gesture {
  startX: number;
  startY: number;
  pulling: boolean;
  armed: boolean;
}

/**
 * Lets the user pull down at the top of a list to refresh it, like in iOS
 * and Android apps. Pulling only works with touch, so also give mouse and
 * keyboard users a way to refresh, like a button.
 */
export const PullToRefresh = withAs<PullToRefreshProps, 'div'>(
  function PullToRefresh({
    as: Component = 'div',
    onRefresh,
    refreshing,
    disabled = false,
    children,
    className,
    ref: userRef,
    ...props
  }) {
    const rootRef = useRef<HTMLElement>(null);
    const indicatorRef = useRef<HTMLDivElement>(null);
    const forkedRef = useForkedRef(userRef, rootRef);

    const [pending, setPending] = useState(false);
    const [minSpin, setMinSpin] = useState(false);
    const spinning = (refreshing ?? pending) || minSpin;

    const onRefreshRef = useRef(onRefresh);
    const spinningRef = useRef(spinning);
    useEffect(() => {
      onRefreshRef.current = onRefresh;
      spinningRef.current = spinning;
    });
    // Set when a pull starts, so the click at the end of it can be stopped.
    const wasPulledRef = useRef(false);

    useEffect(() => {
      if (!minSpin) {
        return;
      }
      const timeout = setTimeout(() => setMinSpin(false), MIN_SPIN_TIME);
      return () => clearTimeout(timeout);
    }, [minSpin]);

    useEffect(() => {
      const root = rootRef.current;
      const indicator = indicatorRef.current;
      if (disabled || !root || !indicator) {
        return;
      }

      let gesture: Gesture | null = null;

      // Moves the indicator with a CSS variable, so pulling does not
      // re-render. `null` removes it again, and the CSS takes over.
      const setProgress = (progress: number | null) => {
        if (progress == null) {
          indicator.removeAttribute('data-pulling');
          indicator.style.removeProperty('--pull');
        } else {
          indicator.setAttribute('data-pulling', '');
          indicator.style.setProperty('--pull', `${progress}`);
        }
      };

      const refresh = () => {
        spinningRef.current = true;
        setMinSpin(true);
        const result = onRefreshRef.current();
        if (isPromiseLike(result)) {
          setPending(true);
          const done = () => setPending(false);
          Promise.resolve(result).then(done, done);
        }
      };

      const onTouchStart = (e: TouchEvent) => {
        wasPulledRef.current = false;
        gesture =
          e.touches.length === 1 && isAtTop(e.target as Element, root)
            ? {
                startX: e.touches[0].clientX,
                startY: e.touches[0].clientY,
                pulling: false,
                armed: false,
              }
            : null;
      };

      const onTouchMove = (e: TouchEvent) => {
        if (gesture == null) {
          return;
        }
        if (e.touches.length !== 1) {
          end(false);
          return;
        }
        const dx = e.touches[0].clientX - gesture.startX;
        const dy = e.touches[0].clientY - gesture.startY;

        if (!gesture.pulling) {
          // Moving up or sideways scrolls, as normal.
          if (dy < 0 || Math.abs(dx) > Math.abs(dy)) {
            if (Math.abs(dx) >= START_DISTANCE || dy <= -START_DISTANCE) {
              gesture = null;
            }
            return;
          }
          // Stop the browser from scrolling, bouncing or reloading the page
          // while we are not yet sure, or it takes the touch.
          if (e.cancelable) {
            e.preventDefault();
          }
          if (dy < START_DISTANCE) {
            return;
          }
          gesture.pulling = true;
          wasPulledRef.current = true;
        }

        if (e.cancelable) {
          e.preventDefault();
        }
        // While refreshing, a new pull only stops the browser from taking
        // it, so it does not reload the page.
        if (spinningRef.current) {
          gesture.armed = false;
          setProgress(null);
          return;
        }
        const progress = Math.min(1, Math.max(0, dy) / PULL_DISTANCE);
        setProgress(progress);
        if (progress === 1 && !gesture.armed) {
          haptic();
        }
        gesture.armed = progress === 1;
      };

      const end = (shouldRefresh: boolean) => {
        const current = gesture;
        gesture = null;
        if (!current?.pulling) {
          return;
        }
        setProgress(null);
        if (shouldRefresh && current.armed) {
          refresh();
        }
      };

      const onTouchEnd = () => end(true);
      const onTouchCancel = () => end(false);

      root.addEventListener('touchstart', onTouchStart, { passive: true });
      // Not passive, so it can stop the browser from scrolling.
      root.addEventListener('touchmove', onTouchMove, { passive: false });
      root.addEventListener('touchend', onTouchEnd);
      root.addEventListener('touchcancel', onTouchCancel);
      return () => {
        setProgress(null);
        root.removeEventListener('touchstart', onTouchStart);
        root.removeEventListener('touchmove', onTouchMove);
        root.removeEventListener('touchend', onTouchEnd);
        root.removeEventListener('touchcancel', onTouchCancel);
      };
    }, [disabled, Component]);

    // A pull that ends on a link should not follow the link. This is its own
    // effect, so it is still there when a refresh starts at the end of the
    // pull and the click comes after.
    useEffect(() => {
      // The root is always rendered, so the ref is set here.
      const root = rootRef.current!;
      const onPointerDown = () => {
        wasPulledRef.current = false;
      };
      // Only clicks from the pointer. A click from the keyboard, a screen
      // reader or `element.click()` has `detail` 0, and must still work.
      const onClick = (e: MouseEvent) => {
        if (wasPulledRef.current && e.detail > 0) {
          wasPulledRef.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      };
      root.addEventListener('pointerdown', onPointerDown, true);
      root.addEventListener('click', onClick, true);
      return () => {
        root.removeEventListener('pointerdown', onPointerDown, true);
        root.removeEventListener('click', onClick, true);
      };
    }, [Component]);

    return (
      <Component
        aria-busy={spinning || undefined}
        {...props}
        ref={forkedRef}
        className={cx(styles.root, className)}
      >
        <div
          ref={indicatorRef}
          className={cx(styles.indicator, spinning && styles.refreshing)}
          aria-hidden
        >
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" pathLength={100} />
          </svg>
        </div>
        {children}
      </Component>
    );
  },
);

// True when nothing between the finger and the scroll area around the
// component is scrolled down, so a pull down cannot scroll anything. Scroll
// areas further out, like the page around a scrolling list, do not matter.
// A box with `overflow: auto` that is as tall as its content is not a scroll
// area, and neither is one that only scrolls sideways.
function isAtTop(target: Element, root: Element) {
  let insideRoot = true;
  for (let element: Element | null = target; element;) {
    if (element.scrollTop > 0) {
      return false;
    }
    if (element === root) {
      insideRoot = false;
    }
    if (
      !insideRoot &&
      element.scrollHeight > element.clientHeight &&
      /auto|scroll/.test(getComputedStyle(element).overflowY)
    ) {
      return true;
    }
    element = element.parentElement;
  }
  return window.scrollY <= 0;
}

// A light tick when the pull is far enough. iOS has no `vibrate`, but it
// ticks when a switch is toggled.
let iosSwitch: HTMLLabelElement | null = null;
function haptic() {
  if (typeof navigator.vibrate === 'function') {
    // Chrome blocks it, with a warning, until the user has tapped the page.
    if (navigator.userActivation?.hasBeenActive ?? true) {
      navigator.vibrate(8);
    }
    return;
  }
  if (!iosSwitch?.isConnected) {
    iosSwitch = document.createElement('label');
    iosSwitch.hidden = true;
    iosSwitch.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    // The app should not see these events, like a "click outside" that
    // closes a popover.
    for (const type of ['click', 'input', 'change']) {
      iosSwitch.addEventListener(type, (e) => e.stopPropagation());
    }
    document.body.append(iosSwitch);
  }
  iosSwitch.click();
}
