import styles from './PullToRefresh.module.scss';

import { type ReactNode, useEffect, useRef, useState } from 'react';

import { useHaptic } from './haptics';
import { isPromiseLike } from './isPromiseLike';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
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
  state: 'tracking' | 'armed' | 'canceled';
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

    // The indicator moves and fades from the first time it shows, not
    // before. Safari can render the app before the CSS has loaded. The
    // hidden indicator is then visible, as it has no styles, and with a
    // transition it would fade out when the CSS is there.
    const [animates, setAnimates] = useState(false);
    if (spinning && !animates) {
      setAnimates(true);
    }

    const haptic = useHaptic();
    const spinningRef = useRef(spinning);
    const hapticRef = useRef(haptic);
    const disarm = useRef<(() => void) | null>(null);
    useSafeLayoutEffect(() => {
      spinningRef.current = spinning;
      hapticRef.current = haptic;
      if (spinning) {
        disarm.current?.();
      }
    });
    // Set when a pull starts, so the click at the end of it can be stopped.
    const wasPulledRef = useRef(false);
    const release = useRef<TouchEvent | null>(null);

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

      // A refresh can start after the last move. Keep blocking the
      // browser's pull gesture, but don't refresh again on release.
      disarm.current = () => {
        if (gesture?.pulling) {
          gesture.state = 'canceled';
          setProgress(null);
        }
      };

      const onTouchStart = (e: TouchEvent) => {
        wasPulledRef.current = false;
        release.current = null;
        end();
        gesture =
          !e.defaultPrevented && e.touches.length === 1
            ? {
                startX: e.touches[0].clientX,
                startY: e.touches[0].clientY,
                pulling: false,
                state: 'tracking',
              }
            : null;
      };

      const onTouchMove = (e: TouchEvent) => {
        if (gesture == null) {
          return;
        }
        // Once the browser claims a scroll, our pull must not refresh too.
        if (e.defaultPrevented || !e.cancelable || e.touches.length !== 1) {
          end();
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
          if (dy < START_DISTANCE) {
            return;
          }
          // A touch move keeps its original target. Only inspect layout
          // for a downward drag, never for a tap or a sideways scroll.
          if (!isAtTop(e.composedPath(), root)) {
            gesture = null;
            return;
          }
          gesture.pulling = true;
          wasPulledRef.current = true;
          setAnimates(true);
        }

        e.preventDefault();
        // While refreshing, a new pull only stops the browser from taking
        // it, so it does not reload the page.
        if (spinningRef.current) {
          disarm.current?.();
        }
        if (gesture.state === 'canceled') {
          return;
        }
        const progress = Math.min(1, Math.max(0, dy) / PULL_DISTANCE);
        setProgress(progress);
        const wasArmed = gesture.state === 'armed';
        gesture.state = progress === 1 ? 'armed' : 'tracking';
        // A light tick when the pull is far enough. Armed first, so a
        // haptic handler that throws does not stop the refresh.
        if (gesture.state === 'armed' && !wasArmed) {
          hapticRef.current('impact');
        }
      };

      const end = () => {
        if (gesture?.pulling) {
          setProgress(null);
        }
        gesture = null;
      };

      // Clear the indicator even if a child stops React propagation. Wait
      // for the child's bubbling onTouchEnd before starting the refresh.
      const onTouchEnd = (event: TouchEvent) => {
        release.current = gesture?.state === 'armed' ? event : null;
        end();
      };

      // Not passive, so it can stop the browser from scrolling. The browser
      // then waits for the page before each scroll starts, and a busy page
      // makes scrolling start late. So it only listens while a pull can
      // start: while the scroll area around it is at the top. A scroll
      // event (`capture`, as it does not bubble) checks again, once per
      // frame. Kept during a pull, so it can end.
      let listening = false;
      let frame = 0;
      const update = () => {
        frame = 0;
        const listen = gesture?.pulling || aroundAtTop(root);
        if (listen === listening) {
          return;
        }
        listening = listen;
        if (listen) {
          root.addEventListener('touchmove', onTouchMove, { passive: false });
        } else {
          root.removeEventListener('touchmove', onTouchMove);
        }
      };

      const onScroll = () => {
        frame ||= requestAnimationFrame(update);
      };

      root.addEventListener('touchstart', onTouchStart, { passive: true });
      root.addEventListener('touchend', onTouchEnd);
      root.addEventListener('touchcancel', end);
      document.addEventListener('scroll', onScroll, {
        capture: true,
        passive: true,
      });
      update();
      return () => {
        disarm.current = null;
        release.current = null;
        setProgress(null);
        cancelAnimationFrame(frame);
        root.removeEventListener('touchstart', onTouchStart);
        root.removeEventListener('touchmove', onTouchMove);
        root.removeEventListener('touchend', onTouchEnd);
        root.removeEventListener('touchcancel', end);
        document.removeEventListener('scroll', onScroll, { capture: true });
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
        // Marks the root for a PullToRefresh around it, see `isAtTop`.
        data-dmk-pull-to-refresh=""
        onTouchEnd={(event) => {
          const pull = release.current;
          release.current = null;
          props.onTouchEnd?.(event);
          if (
            pull === event.nativeEvent &&
            !event.defaultPrevented &&
            !spinningRef.current
          ) {
            spinningRef.current = true;
            setMinSpin(true);
            const result = onRefresh();
            if (isPromiseLike(result)) {
              setPending(true);
              const done = () => setPending(false);
              Promise.resolve(result).then(done, done);
            }
          }
        }}
        ref={forkedRef}
        className={cx(styles.root, className)}
      >
        <div
          ref={indicatorRef}
          className={cx(styles.indicator, spinning && styles.refreshing)}
          data-animates={animates || undefined}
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
//
// Some parts inside the component keep the pull to themselves:
// - Sliders, canvases and controls with `touch-action: none`.
// - A dialog or popover, like a native `<dialog>` in a page of a layout, or
//   a `Popover` that stays in place in a form. A pull there must not
//   refresh what is behind it.
// - A scroll area with `overscroll-behavior-y: contain` or `none`, like the
//   grid of a Spreadsheet. It keeps its scrolling to itself, also at the
//   top.
// - A text area or an editable area. A drag there scrolls the text back
//   to its first line, and a reload would lose what the user wrote. The
//   closest `contenteditable` decides, so a part of an editor that is not
//   editable can still be pulled.
// - Another PullToRefresh, also while it is disabled. Turning off pulling
//   on a list must not hand the pull to the one around it, like the
//   reload of ResponsiveSidebarAppLayout.
// `path` is the event's `composedPath()`, so a dialog in a shadow root, or
// the slot a child is shown in, is seen too.
const POPUPS = 'dialog, [popover], [role="dialog"], [role="alertdialog"]';

// The part of `isAtTop` outside the component: true when the component and
// the elements around it, out to the first scroll area, are not scrolled
// down. Then a pull can start somewhere in the component.
function aroundAtTop(root: Element) {
  let element: Element | null = root;

  while (element) {
    if (element.scrollTop > 0) {
      return false;
    }
    if (isScrollArea(element)) {
      return true;
    }
    element =
      element.parentElement ??
      ((element.getRootNode() as ShadowRoot).host || null);
  }
  return window.scrollY <= 0;
}
const EDITABLE = 'textarea, [contenteditable]';

function isAtTop(path: EventTarget[], root: Element) {
  let insideRoot = true;
  let editableDecided = false;

  for (const target of path) {
    // Skip the shadow roots, the document and the window.
    if ((target as Node).nodeType !== Node.ELEMENT_NODE) {
      continue;
    }
    const element = target as Element;
    if (insideRoot && keepsPull(element, root)) {
      return false;
    }
    if (insideRoot && !editableDecided && element.matches(EDITABLE)) {
      if (element.getAttribute('contenteditable') !== 'false') {
        return false;
      }
      editableDecided = true;
    }
    if (element.scrollTop > 0) {
      return false;
    }
    if (element === root) {
      insideRoot = false;
    }
    if (!insideRoot && isScrollArea(element)) {
      return true;
    }
  }
  return window.scrollY <= 0;
}

function isScrollArea(element: Element) {
  return (
    element.scrollHeight > element.clientHeight &&
    /auto|scroll/.test(getComputedStyle(element).overflowY)
  );
}

// True for a part inside the component that keeps the pull to itself, see
// `isAtTop`.
function keepsPull(element: Element, root: Element) {
  const style = getComputedStyle(element);
  if (
    element.matches('input[type="range"], [role="slider"], canvas') ||
    style.touchAction === 'none'
  ) {
    return true;
  }
  // The component itself can be a dialog or its own scroll area.
  return (
    element !== root &&
    (element.matches(`${POPUPS}, [data-dmk-pull-to-refresh]`) ||
      (/auto|scroll/.test(style.overflowY) &&
        /contain|none/.test(style.overscrollBehaviorY)))
  );
}
