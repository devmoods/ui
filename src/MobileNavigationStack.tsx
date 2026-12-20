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

import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { type SwipeDirection, useSwipeToClose } from './useSwipeToClose';
import { cx, useForkedRef, withAs } from './utils';
import { ViewActiveContext, ViewPortalContext } from './viewActiveContext';

export interface MobileNavigationStackProps {
  /** In order from the root to the current view. Use a stable, unique key per visit. */
  views: readonly { key: string; content: ReactNode }[];
  /** A completed swipe requests one pop. Return a promise for a deferred decision. */
  onBack: () => unknown;
  /** Only enable in hosts without a native back gesture. */
  swipeBack?: boolean;
}

// The app owns history. In particular, changing the views for browser Back
// should neither request another pop nor start an animation.
export const MobileNavigationStack = withAs<MobileNavigationStackProps, 'div'>(
  function MobileNavigationStack({
    as: Component = 'div',
    views,
    onBack,
    swipeBack = false,
    className,
    ref,
    ...props
  }) {
    const mounted = useRef(false);
    const rootRef = useRef<HTMLElement>(null);
    const forkedRef = useForkedRef(ref, rootRef);
    const lastInput = useRef<'pointer' | 'keyboard' | null>(null);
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
        {views.map(({ key, content }, index) => (
          <View
            key={key}
            mounted={mounted}
            lastInput={lastInput}
            active={index === views.length - 1}
            swipeBack={swipeBack && index > 0}
            onBack={onBack}
          >
            {content}
          </View>
        ))}
      </Component>
    );
  },
);

function View({
  active,
  mounted,
  lastInput,
  swipeBack,
  onBack,
  children,
}: {
  active: boolean;
  mounted: RefObject<boolean>;
  lastInput: RefObject<'pointer' | 'keyboard' | null>;
  swipeBack: boolean;
  onBack: MobileNavigationStackProps['onBack'];
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const [parked, setParked] = useState(false);
  const [portals] = useState(() => new Set<HTMLElement>());
  const addPortal = useCallback(
    (node: HTMLElement) => {
      portals.add(node);
      return () => {
        portals.delete(node);
      };
    },
    [portals],
  );
  // A dialog in a nested stack belongs to the enclosing view too.
  const registerPortal = useForkedRef<HTMLElement>(
    use(ViewPortalContext),
    addPortal,
  );

  useSafeLayoutEffect(() => {
    if (!active || parked || !mounted.current) {
      return;
    }
    const panel = panelRef.current!;
    const doc = panel.ownerDocument;
    // Leave focus in an outside control or a field that asked for autoFocus.
    if (
      doc.activeElement !== doc.body &&
      !doc.activeElement?.closest('[inert]')
    ) {
      return;
    }
    // After a tap or a swipe, hide the focus ring. A key brings it back.
    const byPointer = lastInput.current === 'pointer';
    const options = {
      preventScroll: true,
      ...(byPointer && { focusVisible: false }),
    } as FocusOptions;
    // Also clear a mark left by focus that went away without a blur.
    panel.toggleAttribute('data-pointer-focus', byPointer);
    const target = lastFocus.current;
    if (target && panel.contains(target)) {
      target.focus(options);
    }
    // A new view, or the control we came from is gone or disabled.
    if (!panel.contains(doc.activeElement)) {
      panel.focus(options);
    }
    if (doc.activeElement !== panel) {
      panel.removeAttribute('data-pointer-focus');
    }
  }, [active, mounted, lastInput, parked]);

  const visible = use(ViewActiveContext) !== false && active;
  const enabled = visible && swipeBack;
  const swipe = useSwipeToClose({
    enabled,
    panelRef,
    directions: (event) => fromEdge(event, portals),
    onParkedChange: setParked,
    onClose: onBack,
  });

  return (
    // The handlers only show or hide the view's own focus ring.
    // oxlint-disable-next-line jsx_a11y/no-static-element-interactions
    <div
      ref={panelRef}
      className={styles.view}
      inert={!active || parked}
      data-swipe-back={enabled || undefined}
      // A view can scroll even when it contains no controls.
      // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
      tabIndex={0}
      onFocusCapture={(event) => {
        if (event.currentTarget.contains(event.target)) {
          lastFocus.current = event.target;
        }
      }}
      onBlur={(event) => {
        if (event.target === event.currentTarget) {
          event.currentTarget.removeAttribute('data-pointer-focus');
        }
      }}
      onKeyDown={(event) => {
        event.currentTarget.removeAttribute('data-pointer-focus');
      }}
      {...(enabled && swipe)}
    >
      {/* Keep a portaled confirmation usable while its panel is off screen. */}
      <ViewActiveContext value={visible}>
        <ViewPortalContext value={registerPortal}>{children}</ViewPortalContext>
      </ViewActiveContext>
    </div>
  );
}

const openDialog =
  'dialog[open], [role="dialog"]:not([hidden]), [role="alertdialog"]:not([hidden])';

function fromEdge(
  event: PointerEvent<HTMLElement>,
  portals: Set<HTMLElement>,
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
  if ((rtl ? right - clientX : clientX - left) > 28) {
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
    if (
      /^(none|pan-y\b)/.test(style.touchAction) ||
      (node.scrollWidth > node.clientWidth &&
        /auto|scroll/.test(style.overflowX))
    ) {
      return [];
    }
    if (node === panel) {
      break;
    }
  }
  return [rtl ? 'left' : 'right'];
}
