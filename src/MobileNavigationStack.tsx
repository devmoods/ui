import styles from './MobileNavigationStack.module.scss';

import {
  type PointerEvent,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useRef,
  useState,
} from 'react';

import { useAvoidKeyboard } from './useAvoidKeyboard';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import {
  type SwipeDirection,
  type SwipeFollower,
  transformTransition,
  useSwipeToClose,
} from './useSwipeToClose';
import { cx, useForkedRef, withAs } from './utils';
import {
  ViewActiveContext,
  ViewPortalContext,
  useViewPortals,
} from './viewActiveContext';

export interface MobileNavigationStackProps {
  /** In order from the root to the current view. Use a stable, unique key per visit. */
  views: readonly { key: string; content: ReactNode }[];
  /** A completed swipe requests one pop. Return a promise for a deferred decision. */
  onBack: () => unknown;
  /** Slide a single view on push or pop. Defaults to true. */
  animate?: boolean;
  /** Only enable in hosts without a native back gesture. */
  swipeBack?: boolean;
  /**
   * Where a swipe back can start: at the `edge` of the screen, or anywhere on
   * the `screen`, like in iOS 26. Text fields, sliders and what scrolls
   * sideways keep their own drags. Defaults to `edge`.
   */
  swipeArea?: 'edge' | 'screen';
  /**
   * Fit the stack in the part of the screen over the on-screen keyboard. For
   * a stack that fills the screen. Sets `--safe-area-bottom: 0px` on it while
   * the keyboard is open.
   */
  avoidKeyboard?: boolean;
}

// How far from the edge a swipe back can start, in px.
const EDGE_WIDTH = 28;
// How far a covered page rests to the side, in percent of its width. The same
// as in the CSS.
const UNDER_SHIFT = 30;

type Views = MobileNavigationStackProps['views'];
type Slide = { direction: 'push' } | { direction: 'pop'; view: Views[number] };

// Only one step along the same path is a push or pop. A new array with
// the same keys can update the content while a slide is still running.
function nextSlide(
  previous: Views,
  views: Views,
  current?: Slide,
): Slide | undefined {
  const [shorter, longer] =
    previous.length < views.length ? [previous, views] : [views, previous];
  if (
    !shorter.length ||
    !shorter.every(({ key }, i) => longer[i].key === key)
  ) {
    return;
  }
  switch (views.length - previous.length) {
    case 0:
      return current;
    case 1:
      return { direction: 'push' };
    case -1:
      return { direction: 'pop', view: previous[previous.length - 1] };
  }
}

export const MobileNavigationStack = withAs<MobileNavigationStackProps, 'div'>(
  function MobileNavigationStack({
    as: Component = 'div',
    views,
    onBack,
    animate = true,
    swipeBack = false,
    swipeArea = 'edge',
    avoidKeyboard = false,
    className,
    ref,
    ...props
  }) {
    const [previous, setPrevious] = useState(views);
    const [slide, setSlide] = useState<Slide>();
    if (views !== previous) {
      setPrevious(views);
      setSlide(animate ? nextSlide(previous, views, slide) : undefined);
    } else if (!animate && slide) {
      setSlide(undefined);
    }
    const finishSlide = useCallback(() => setSlide(undefined), []);
    // Keep the outgoing panel under its original key. Only the app's
    // current view can take focus, handle gestures or show a popup.
    const panels = slide?.direction === 'pop' ? [...views, slide.view] : views;
    const mounted = useRef(false);
    const rootRef = useRef<HTMLElement>(null);
    const forkedRef = useForkedRef(ref, rootRef);
    const lastInput = useRef<'pointer' | 'keyboard' | null>(null);
    useAvoidKeyboard(rootRef, avoidKeyboard);
    useSafeLayoutEffect(() => {
      mounted.current = true;
      // A tap does not focus a button in Safari on iOS, so a view focused
      // after it would get a focus ring around the whole page.
      const doc = rootRef.current?.ownerDocument ?? document;
      const onPointerDown = () => {
        lastInput.current = 'pointer';
      };

      const onKeyDown = () => {
        lastInput.current = 'keyboard';
      };
      doc.addEventListener('pointerdown', onPointerDown, true);
      doc.addEventListener('keydown', onKeyDown, true);
      return () => {
        mounted.current = false;
        doc.removeEventListener('pointerdown', onPointerDown, true);
        doc.removeEventListener('keydown', onKeyDown, true);
      };
    }, []);

    return (
      <Component
        {...props}
        ref={forkedRef}
        className={cx(styles.root, className)}
      >
        {panels.map(({ key, content }, index) => (
          <View
            key={key}
            mounted={mounted}
            lastInput={lastInput}
            active={index === views.length - 1}
            covered={index < views.length - 1}
            last={index === panels.length - 1}
            stackSlide={slide?.direction}
            onSlideEnd={finishSlide}
            swipeBack={swipeBack && index > 0}
            swipeArea={swipeArea}
            onBack={onBack}
          >
            {content}
          </View>
        ))}
      </Component>
    );
  },
);

// An outer view can restore focus to a nested view, or start a swipe
// outside it. Hide only the focused view's ring, leaving controls alone.
function hideViewFocusRing(content: HTMLElement) {
  const focused = content.ownerDocument.activeElement;
  if (
    focused?.hasAttribute('data-dmk-navigation-view') &&
    content.contains(focused)
  ) {
    focused.toggleAttribute('data-pointer-focus', true);
  }
}

function View({
  active,
  covered,
  last,
  stackSlide,
  onSlideEnd,
  mounted,
  lastInput,
  swipeBack,
  swipeArea,
  onBack,
  children,
}: {
  active: boolean;
  covered: boolean;
  last: boolean;
  stackSlide?: Slide['direction'];
  onSlideEnd: () => void;
  mounted: RefObject<boolean>;
  lastInput: RefObject<'pointer' | 'keyboard' | null>;
  swipeBack: boolean;
  swipeArea: 'edge' | 'screen';
  onBack: MobileNavigationStackProps['onBack'];
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const [parked, setParked] = useState(false);
  const inert = !active || parked;
  const slide = last ? stackSlide : undefined;
  const { portals, registerPortal } = useViewPortals();

  // A covered view rests a bit to the side, and moves in place when the page
  // over it goes away. The first effect here, so the attribute is set before
  // moving focus applies the styles and starts the slide. CSS cannot see a
  // `direction` that is set with CSS.
  useSafeLayoutEffect(() => {
    if (!covered) {
      return;
    }
    const panel = panelRef.current!;
    panel.dataset.covered =
      getComputedStyle(panel).direction === 'rtl' ? 'right' : 'left';
    return () => {
      delete panel.dataset.covered;
    };
  }, [covered]);

  // A touch can end over a different panel as it slides. Cancel it at
  // the start so the browser cannot click a newly exposed control.
  // React's touchstart listener is passive.
  useSafeLayoutEffect(() => {
    if (!inert) {
      return;
    }
    const panel = panelRef.current!;
    const preventTap = (event: TouchEvent) => {
      if (event.cancelable) {
        event.preventDefault();
      }
    };
    panel.addEventListener('touchstart', preventTap, { passive: false });
    return () => panel.removeEventListener('touchstart', preventTap);
  }, [inert]);

  useSafeLayoutEffect(() => {
    if (inert || !mounted.current) {
      return;
    }
    const content = contentRef.current!;
    const doc = content.ownerDocument;
    // Leave focus in an outside control or a field that asked for autoFocus.
    if (
      doc.activeElement !== doc.body &&
      !doc.activeElement?.closest('[inert]')
    ) {
      return;
    }
    const target = lastFocus.current;
    if (target && content.contains(target)) {
      target.focus({ preventScroll: true });
    }
    // A new view, or the control we came from is gone or disabled.
    if (!content.contains(doc.activeElement)) {
      content.focus({ preventScroll: true });
    }
    if (lastInput.current === 'pointer') {
      hideViewFocusRing(content);
    }
  }, [inert, mounted, lastInput]);

  const visible = use(ViewActiveContext) !== false && active;
  const enabled = visible && swipeBack;
  const swipe = useSwipeToClose({
    enabled,
    panelRef,
    // Wait for a stationary edge and a visible parent to peek at.
    directions: (event) =>
      stackSlide ? [] : backDirection(event, portals, swipeArea),
    closeFraction: 0.5,
    shared: swipeArea === 'screen',
    follow: (progress) => moveUnder(panelRef.current, progress),
    onParkedChange: setParked,
    onClose: onBack,
  });

  // An interrupted pop can turn back into a push of the same panel.
  // Only a newly mounted panel needs a starting position.
  const startOffscreen = useRef(slide === 'push');
  useSafeLayoutEffect(() => {
    if (!slide) {
      return;
    }
    // A completed swipe already moved this panel off screen, even if
    // the app took time to update its views. No second slide is needed.
    if (parked) {
      onSlideEnd();
      return;
    }
    const panel = panelRef.current!;
    if (startOffscreen.current || slide === 'pop') {
      panel.dataset.edge =
        getComputedStyle(panel).direction === 'rtl' ? 'left' : 'right';
    }
    if (startOffscreen.current) {
      startOffscreen.current = false;
      // Apply the starting transform before transitioning to the center.
      panel.getBoundingClientRect();
      delete panel.dataset.edge;
    }
    const transition = transformTransition(panel);
    if (!transition) {
      delete panel.dataset.edge;
      onSlideEnd();
      return;
    }
    let current = true;
    const finish = () => {
      if (current) {
        onSlideEnd();
      }
    };
    // Cancellation also ends this slide unless navigation superseded it.
    void transition.finished.then(finish, finish);
    return () => {
      current = false;
      delete panel.dataset.edge;
    };
  }, [slide, parked, onSlideEnd]);

  return (
    // The moving panel catches taps over the inert content. Otherwise
    // the browser would hit the parent through the departing view.
    // oxlint-disable-next-line jsx_a11y/no-static-element-interactions
    <div
      ref={panelRef}
      className={styles.view}
      data-slide={slide}
      data-along={(stackSlide && !last) || undefined}
      data-swipe-back={enabled || undefined}
      // Leave focus on the control we just returned to.
      onMouseDown={
        slide === 'pop' ? (event) => event.preventDefault() : undefined
      }
      {...(enabled && swipe)}
    >
      {/* Only navigation views hide their ring on touch. */}
      {/* oxlint-disable-next-line jsx_a11y/no-static-element-interactions */}
      <div
        ref={contentRef}
        className={styles.content}
        data-dmk-navigation-view=""
        inert={inert}
        // A view can scroll even when it contains no controls.
        // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
        tabIndex={0}
        onFocusCapture={(event) => {
          const content = event.currentTarget;
          if (content.contains(event.target)) {
            lastFocus.current = event.target;
          }
          // Clear any mark left without a blur. Tab can come from an iframe
          // whose keydown this document never saw.
          if (event.target === content) {
            content.removeAttribute('data-pointer-focus');
          }
        }}
        onPointerDownCapture={(event) => {
          hideViewFocusRing(event.currentTarget);
        }}
        onBlur={(event) => {
          if (event.target === event.currentTarget) {
            event.currentTarget.removeAttribute('data-pointer-focus');
          }
        }}
        onKeyDown={(event) => {
          event.currentTarget.removeAttribute('data-pointer-focus');
        }}
      >
        {/* Keep a portaled confirmation usable while its panel is off screen. */}
        <ViewActiveContext value={visible}>
          <ViewPortalContext value={registerPortal}>
            {children}
          </ViewPortalContext>
        </ViewActiveContext>
      </div>
      <div className={styles.dim} />
    </div>
  );
}

const openDialog =
  'dialog[open], [role="dialog"]:not([hidden]), [role="alertdialog"]:not([hidden])';

// The page under follows the finger from its place in the CSS.
function moveUnder(
  panel: HTMLElement | null,
  progress: number,
): SwipeFollower[] {
  const under = panel?.previousElementSibling as HTMLElement | null | undefined;
  // An `as` component can put other elements around the views.
  if (!under?.dataset.covered) {
    return [];
  }
  const followers: SwipeFollower[] = [
    [under.lastElementChild as HTMLElement, { opacity: `${1 - progress}` }],
  ];
  // With reduced motion only the page under the finger moves.
  if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    const side = under.dataset.covered === 'right' ? 1 : -1;
    const x = side * UNDER_SHIFT * (1 - progress);
    followers.push([under, { transform: `translateX(${x}%)` }]);
  }
  return followers;
}

function backDirection(
  event: PointerEvent<HTMLElement>,
  portals: Set<HTMLElement>,
  area: 'edge' | 'screen',
): SwipeDirection[] {
  const { currentTarget: panel, clientX, pointerType } = event;
  const target = event.target as Element;
  // Events from portals and nested stacks also bubble through the React tree.
  if (
    pointerType !== 'touch' ||
    target.closest('[data-swipe-back]') !== panel
  ) {
    return [];
  }
  const rtl = getComputedStyle(panel).direction === 'rtl';
  const { left, right } = panel.getBoundingClientRect();
  const atEdge = (rtl ? right - clientX : clientX - left) <= EDGE_WIDTH;
  // The timeline in the browser's own media controls is a slider we can not
  // see.
  if (
    !atEdge &&
    (area === 'edge' || target.closest('video[controls], audio[controls]'))
  ) {
    return [];
  }
  if (panel.querySelector(openDialog)) {
    return [];
  }
  for (const portal of portals) {
    if (portal.matches(openDialog) || portal.querySelector(openDialog)) {
      return [];
    }
  }
  // A chart can reserve horizontal drags without scrolling. A carousel
  // owns both directions, even at the end of its scroll range. Keep native
  // panning on the panel too. The hook blocks only moves it takes.
  for (let node: Element | null = target; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    // A row with actions reserves sideways drags too, but only the one that
    // opens it. When it is open, a swipe back closes the row.
    const row = node.getAttribute('data-swipe-row');
    if (
      row === 'open' ||
      (row == null && /^(none|pan-y\b)/.test(style.touchAction)) ||
      (/auto|scroll/.test(style.overflowX) &&
        node.scrollWidth > node.clientWidth)
    ) {
      return [];
    }
    if (node === panel) {
      break;
    }
  }
  return [rtl ? 'left' : 'right'];
}
