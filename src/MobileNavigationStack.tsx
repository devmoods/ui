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

import { isAtBackEdge } from './backEdge';
import { updateFadeTop } from './stackFadeTop';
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
  /**
   * Go back with a swipe. Only where the browser or web view has no swipe back
   * of its own, or both move at once. A browser tab has one, and so has an app
   * on the home screen of an iPhone when the browser's history has a page to
   * go back to. Use `swipeBack` from `useStackHistory` with `singleEntry`, or
   * turn it on in your own native shell where the web view has
   * `allowsBackForwardNavigationGestures = false`.
   */
  swipeBack?: boolean | undefined;
  /**
   * Where a swipe back can start: at the `edge` of the screen, or anywhere on
   * the `screen`, like in iOS 26. Text fields, sliders and what scrolls
   * sideways keep their own drags, but a swipe from the edge goes back over
   * what scrolls sideways. Defaults to `edge`.
   */
  swipeArea?: 'edge' | 'screen';
  /**
   * Fit the stack in the part of the screen over the on-screen keyboard. Only
   * for a stack that fills the screen, as the keyboard can cover the field in a
   * smaller one. Sets `--safe-area-bottom: 0px` on it while the keyboard is
   * open.
   */
  avoidKeyboard?: boolean;
}

// How far a covered page rests to the side, in percent of its width. The same
// as in the CSS.
const UNDER_SHIFT = 30;

type Views = MobileNavigationStackProps['views'];

/** The element of each view, by its key. */
type PanelElements = Map<string, HTMLElement>;

interface Slide {
  /** All that shows, from the bottom to the top. */
  panels: Views;
  /** The keys of the views that slide out. They stay until that has ended. */
  leaving: readonly string[];
  /** The key of the view that slides in. */
  entering?: string;
}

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
  if (previous.length === views.length) {
    return current;
  }
  if (longer.length - shorter.length > 1) {
    return;
  }

  // Views that were already on their way out stay over the others. The view
  // under them is not in place yet, so there would be a gap without them.
  const panels = updatePanels(current?.panels ?? previous, previous);
  const entering =
    views.length > previous.length ? views[views.length - 1] : undefined;
  if (entering) {
    // It can still be on its way out. Then it turns around, over the page that
    // is under it now.
    const indexOf = (view: Views[number]) =>
      panels.findIndex(({ key }) => key === view.key);
    const index = indexOf(entering);
    if (index < indexOf(previous[previous.length - 1])) {
      if (index !== -1) {
        panels.splice(index, 1);
      }
      panels.push(entering);
    }
  }
  const kept = new Set(views.map(({ key }) => key));
  return {
    panels,
    leaving: panels.map(({ key }) => key).filter((key) => !kept.has(key)),
    entering: entering?.key,
  };
}

/** The slides that are left when the one of this view has ended. */
function endSlide(slide: Slide | undefined, ended: string): Slide | undefined {
  if (!slide) {
    return;
  }
  const leaving = slide.leaving.filter((key) => key !== ended);
  const entering = slide.entering === ended ? undefined : slide.entering;
  if (!leaving.length && !entering) {
    return;
  }
  return {
    panels: slide.leaving.includes(ended)
      ? slide.panels.filter(({ key }) => key !== ended)
      : slide.panels,
    leaving,
    entering,
  };
}

/** The same panels, with the content the app gives them now. */
const updatePanels = (panels: Views, views: Views) =>
  panels.map((panel) => views.find((view) => view.key === panel.key) ?? panel);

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
    const finishSlide = useCallback(
      (key: string) => setSlide((current) => endSlide(current, key)),
      [],
    );
    // Keep the outgoing panels under their original keys. Only the app's
    // current view can take focus, handle gestures or show a popup.
    const panels = slide ? updatePanels(slide.panels, views) : views;
    const activeKey = views.at(-1)?.key;
    const mounted = useRef(false);
    const rootRef = useRef<HTMLElement>(null);
    const panelElements = useRef<PanelElements>(new Map());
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

    // Before the slide shows the dim and the shadow. Also when a slide starts
    // before the last one has ended, as the stack can have another place then.
    useSafeLayoutEffect(() => {
      if (slide) {
        panelElements.current.forEach(updateFadeTop);
      }
    }, [slide]);

    return (
      <Component
        {...props}
        ref={forkedRef}
        className={cx(styles.root, className)}
      >
        {panels.map(({ key, content }, index) => (
          <View
            key={key}
            viewKey={key}
            underKey={panels[index - 1]?.key}
            panelElements={panelElements}
            mounted={mounted}
            lastInput={lastInput}
            active={key === activeKey}
            slide={
              slide?.leaving.includes(key)
                ? 'pop'
                : key === slide?.entering
                  ? 'push'
                  : undefined
            }
            isSliding={slide !== undefined}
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
  viewKey,
  underKey,
  panelElements,
  active,
  slide,
  isSliding,
  onSlideEnd,
  mounted,
  lastInput,
  swipeBack,
  swipeArea,
  onBack,
  children,
}: {
  viewKey: string;
  /** The view under this one. */
  underKey?: string;
  panelElements: RefObject<PanelElements>;
  active: boolean;
  /** Its own slide, in or out. */
  slide?: 'push' | 'pop';
  /** Any view in the stack slides. */
  isSliding: boolean;
  onSlideEnd: (viewKey: string) => void;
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
  const covered = !active && slide !== 'pop';
  const { portals, registerPortal } = useViewPortals();

  useSafeLayoutEffect(() => {
    const elements = panelElements.current;
    elements.set(viewKey, panelRef.current!);
    return () => {
      elements.delete(viewKey);
    };
  }, [viewKey, panelElements]);

  // Not the element before it, as an `as` component can wrap each view.
  const getUnder = () =>
    underKey === undefined ? undefined : panelElements.current.get(underKey);

  // A covered view rests a bit to the side, and moves in place when the page
  // over it goes away. This is before the effects for focus, so the attribute
  // is set before moving focus applies the styles and starts the slide.
  useSafeLayoutEffect(() => {
    const panel = panelRef.current!;
    if (covered) {
      updateSide(panel);
    } else if (panel.dataset.covered) {
      updateSide(panel);
      delete panel.dataset.covered;
    }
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
    directions: (event) => {
      const directions = isSliding
        ? []
        : backDirection(event, portals, swipeArea);
      const under = getUnder();
      if (directions.length && under) {
        updateSide(under);
        updateFadeTop(under);
        updateFadeTop(panelRef.current!);
      }
      return directions;
    },
    closeFraction: 0.5,
    forwardOnly: true,
    waitForSwipe: swipeArea === 'screen',
    winsOverScroll: ({ currentTarget, target, clientX }) =>
      isAtBackEdge(currentTarget, clientX) &&
      isInSideScroller(target as Element, currentTarget),
    follow: (progress) => moveUnder(getUnder(), progress),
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
      onSlideEnd(viewKey);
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
      onSlideEnd(viewKey);
      return;
    }
    let current = true;
    const finish = () => {
      if (current) {
        onSlideEnd(viewKey);
      }
    };
    // Cancellation also ends this slide unless navigation superseded it.
    void transition.finished.then(finish, finish);
    return () => {
      current = false;
      delete panel.dataset.edge;
    };
  }, [slide, parked, viewKey, onSlideEnd]);

  return (
    // The moving panel catches taps over the inert content. Otherwise
    // the browser would hit the parent through the departing view.
    // oxlint-disable-next-line jsx_a11y/no-static-element-interactions
    <div
      ref={panelRef}
      className={styles.view}
      data-slide={slide}
      data-along={(isSliding && !slide) || undefined}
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
      <div className={styles.shadow} />
      <div className={styles.dim} />
    </div>
  );
}

const openDialog =
  'dialog[open], [role="dialog"]:not([hidden]), [role="alertdialog"]:not([hidden])';

// The side a covered view rests at. CSS cannot see a `direction` that is set
// with CSS. It can change while the view is covered, so this runs again before
// the view moves, and puts it at the other side without a slide.
function updateSide(panel: HTMLElement) {
  const side = getComputedStyle(panel).direction === 'rtl' ? 'right' : 'left';
  const { covered } = panel.dataset;
  if (covered === side) {
    return;
  }
  panel.dataset.covered = side;
  if (covered) {
    panel.style.transition = 'none';
    panel.getBoundingClientRect();
    panel.style.removeProperty('transition');
  }
}

// The page under follows the finger from its place in the CSS.
function moveUnder(
  under: HTMLElement | undefined,
  progress: number,
): SwipeFollower[] {
  if (!under) {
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

/** Whether something in the view scrolls sideways under the finger. */
function isInSideScroller(target: Element, panel: Element) {
  for (let node: Element | null = target; node; node = node.parentElement) {
    if (
      /auto|scroll/.test(getComputedStyle(node).overflowX) &&
      node.scrollWidth > node.clientWidth
    ) {
      return true;
    }
    if (node === panel) {
      break;
    }
  }
  return false;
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
  const atEdge = isAtBackEdge(panel, clientX);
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
  // A carousel owns both directions, even at the end of its scroll range, but
  // not from the edge, as in iOS. Keep native panning on the panel too. The
  // hook blocks only moves it takes.
  if (!atEdge && isInSideScroller(target, panel)) {
    return [];
  }
  // A chart can reserve horizontal drags without scrolling.
  for (let node: Element | null = target; node; node = node.parentElement) {
    // A row with actions reserves sideways drags too, but only the one that
    // opens it. When it is open, a swipe back closes the row, but not from the
    // edge, as in iOS.
    const row = node.getAttribute('data-swipe-row');
    if (
      (row === 'open' && !atEdge) ||
      (row == null &&
        /^(none|pan-y\b)/.test(getComputedStyle(node).touchAction))
    ) {
      return [];
    }
    if (node === panel) {
      break;
    }
  }
  return [rtl ? 'left' : 'right'];
}
